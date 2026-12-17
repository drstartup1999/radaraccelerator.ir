import { ForbiddenException, Injectable } from '@nestjs/common';
import {
  ADMIN_PERMISSIONS,
  DEFAULT_PREFERENCES,
  type AdminPermission,
  type LifecyclePosition,
  type Me,
  type Role,
  type WorkspaceKey,
  type WorkspaceNavigation,
} from '@radar/contracts';
import type { Prisma } from '@radar/db';
import { PrismaService } from '../../core/prisma.service.js';
import { RegistryService } from '../registry/registry.service.js';
import { buildNavigation, canEnterWorkspace, workspacesFor, type AccessContext, hasAdminPermission } from './capability-engine.js';

interface CompanyEnrollment {
  enrollmentId: string;
  programId: string;
  programTitle: string;
  position: LifecyclePosition;
}

function positionOf(level: string, subStatus: string): LifecyclePosition {
  if (level === 'accepted') return subStatus === 'graduated' ? 'graduated' : 'participant';
  if (level === 'applicant') return 'applicant';
  return 'registered';
}

const POSITION_RANK: Record<LifecyclePosition, number> = { registered: 0, applicant: 1, graduated: 2, participant: 3 };

/** Loads everything the capability engine needs for a user. The engine itself stays pure. */
@Injectable()
export class AccessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly registry: RegistryService,
  ) {}

  /** Grants a platform-wide role. Public so sign-up can give a new user the company role. */
  async grantRole(tx: Prisma.TransactionClient, userId: string, role: Role) {
    await tx.roleAssignment.create({ data: { userId, role, scopeType: 'platform' } });
  }

  private async loadUser(userId: string) {
    return this.prisma.client.user.findUniqueOrThrow({
      where: { id: userId },
      include: {
        roles: true,
        preference: true,
        permissionGrants: { include: { profile: true } },
        companyMembers: {
          where: { inviteStatus: 'active' },
          include: { company: { include: { enrollments: { include: { program: { select: { title: true } } } } } } },
        },
      },
    });
  }

  /**
   * The enrollment the company workspace shows. With several programs, the most advanced active one
   * (a program switcher arrives with multi-program companies).
   */
  private currentEnrollment(user: Awaited<ReturnType<AccessService['loadUser']>>): CompanyEnrollment | null {
    const member = user.companyMembers[0];
    if (!member) return null;
    const live = member.company.enrollments
      .filter((e) => e.subStatus !== 'rejected' && e.subStatus !== 'withdrawn')
      .map((e) => ({
        enrollmentId: e.id,
        programId: e.programId,
        programTitle: e.program.title,
        position: positionOf(e.level, e.subStatus),
        updatedAt: e.updatedAt,
      }))
      .sort((a, b) => POSITION_RANK[b.position] - POSITION_RANK[a.position] || b.updatedAt.getTime() - a.updatedAt.getTime());
    return live[0] ?? null;
  }

  async context(userId: string, ws?: WorkspaceKey) {
    const user = await this.loadUser(userId);
    const roles = new Set<Role>(user.roles.map((r) => r.role as Role));
    const adminPermissions = new Set<AdminPermission>(
      user.permissionGrants
        .flatMap((g) => g.profile.permissions)
        .filter((p): p is AdminPermission => (ADMIN_PERMISSIONS as readonly string[]).includes(p)),
    );
    const enrollment = this.currentEnrollment(user);
    const ctx: AccessContext = {
      roles,
      adminPermissions,
      lifecycle: enrollment?.position ?? (roles.has('company_member') ? 'registered' : null),
      disabledModules: ws ? await this.registry.disabledModules(ws, enrollment?.programId ?? null) : new Set(),
    };
    return { user, ctx, enrollment };
  }

  /** Public service for other modules: does the user hold this admin permission (manage implies view)? */
  async can(userId: string, perm: AdminPermission): Promise<boolean> {
    const { ctx } = await this.context(userId);
    return hasAdminPermission(ctx, perm);
  }

  async me(userId: string): Promise<Me> {
    const { user, ctx } = await this.context(userId);
    const p = user.preference;
    const company = user.companyMembers[0]?.company;
    return {
      id: user.id,
      fullName: user.fullName,
      mobile: user.mobile,
      roles: [...ctx.roles],
      workspaces: workspacesFor(ctx),
      company: company ? { id: company.id, name: company.name } : null,
      preferences: p
        ? { theme: p.theme, density: p.density, fontSize: p.fontSize, sidebarCollapsed: p.sidebarCollapsed, calendar: p.calendar }
        : DEFAULT_PREFERENCES,
    };
  }

  async navigation(userId: string, ws: WorkspaceKey): Promise<WorkspaceNavigation> {
    const { ctx, enrollment } = await this.context(userId, ws);
    if (!canEnterWorkspace(ctx, ws)) throw new ForbiddenException('به این فضای کاری دسترسی ندارید.');
    return {
      workspace: ws,
      items: buildNavigation(this.registry.registry, ws, ctx),
      lifecycle: ws === 'company' ? ctx.lifecycle : null,
      program: ws === 'company' && enrollment ? { id: enrollment.programId, title: enrollment.programTitle } : null,
    };
  }
}
