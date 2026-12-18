import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  GRADUATION_REASON,
  LIFECYCLE_REASON_LABELS,
  type GraduateInput,
  ADMIN_COMPANIES_PAGE_SIZE,
  canTagCoaches,
  enrollmentStateLabel,
  type AdminCompanyDetail,
  type AdminCompanyPage,
  type AdminCompanyRow,
  type CompanyQuery,
  type EnrollmentSummary,
  type LifecycleLevel,
  type LifecycleSubStatus,
  type PersonRef,
} from '@radar/contracts';
import { Prisma } from '@radar/db';
import { PrismaService } from '../../core/prisma.service.js';
import { AccessService } from '../access/access.service.js';
import { AuditService } from '../audit/audit.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';
import { ProgramsService } from '../programs/programs.module.js';

type Actor = { id: string; ip: string | null };
const STALE = 'وضعیت این شرکت در این فاصله تغییر کرده است. صفحه را دوباره باز کنید.';
const include = {
  members: { where: { inviteStatus: 'active' as const }, orderBy: { createdAt: 'asc' as const } },
  enrollments: { include: { coaches: { where: { untilAt: null } } }, orderBy: { createdAt: 'desc' as const } },
};
type CompanyRecord = Prisma.CompanyGetPayload<{ include: typeof include }>;

/** state key as stored in lifecycle history, e.g. `applicant:active`. */
const stateLabel = (key: string) => {
  const [level, sub] = key.split(':') as [LifecycleLevel, LifecycleSubStatus];
  return enrollmentStateLabel(level, sub ?? 'active');
};

/**
 * Admin › Companies (Admin spec §6) and coach tagging (D-05). Reads need companies.view (nav guard);
 * tagging needs companies.manage. Only coaches on the program's own staff can be tagged (D-06: each
 * program has its own coaching space). Untagging keeps the assignment as history (untilAt).
 */
@Injectable()
export class CompaniesAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly users: UserDirectoryService,
    private readonly programs: ProgramsService,
    private readonly audit: AuditService,
  ) {}

  async list(query: CompanyQuery): Promise<AdminCompanyPage> {
    const where: Prisma.CompanyWhereInput = {};
    if (query.q) where.name = { contains: query.q, mode: 'insensitive' };
    if (query.program === 'none') where.enrollments = { none: {} };
    else if (query.program !== 'all') where.enrollments = { some: { programId: query.program } };
    const [total, rows, options] = await Promise.all([
      this.prisma.client.company.count({ where }),
      this.prisma.client.company.findMany({ where, include, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], skip: (query.page - 1) * ADMIN_COMPANIES_PAGE_SIZE, take: ADMIN_COMPANIES_PAGE_SIZE }),
      this.programs.options(),
    ]);
    const ctx = await this.context(rows);
    return { items: rows.map((c) => this.row(c, ctx)), total, page: query.page, pageSize: ADMIN_COMPANIES_PAGE_SIZE, programs: options };
  }

  async detail(id: string): Promise<AdminCompanyDetail> {
    const c = await this.prisma.client.company.findUnique({ where: { id }, include });
    if (!c) throw new NotFoundException('این شرکت پیدا نشد.');
    const enrollmentIds = c.enrollments.map((e) => e.id);
    const [history, assignments, staff, graduations] = await Promise.all([
      this.prisma.client.lifecycleHistory.findMany({ where: { enrollmentId: { in: enrollmentIds } }, orderBy: { at: 'desc' } }),
      this.prisma.client.coachAssignment.findMany({ where: { enrollmentId: { in: enrollmentIds } }, orderBy: { fromAt: 'desc' } }),
      Promise.all(c.enrollments.map((e) => this.programs.adminSummary(e.programId))),
      this.prisma.client.graduationRecord.findMany({ where: { enrollmentId: { in: enrollmentIds } } }),
    ]);
    const graduators = await this.users.basics(graduations.map((g) => g.actorId));
    const coachIds = staff.flatMap((p) => p?.staff.filter((s) => s.role === 'coach').map((s) => s.userId) ?? []);
    const ctx = await this.context([c], [...coachIds, ...assignments.flatMap((a) => [a.coachUserId, ...(a.assignedById ? [a.assignedById] : [])])]);
    const contacts = await this.users.contacts(c.members.map((m) => m.userId));
    const row = this.row(c, ctx);
    return {
      ...row,
      members: c.members.flatMap((m) => {
        const u = contacts.get(m.userId);
        return u ? [{ id: u.id, fullName: u.fullName, mobile: u.mobile, memberRole: m.memberRole }] : [];
      }),
      enrollments: row.enrollments.map((e, i) => {
        const program = staff[i];
        const candidates = (program?.staff ?? []).filter((s) => s.role === 'coach').map((s) => ctx.people.get(s.userId)).filter((p): p is PersonRef & { active: boolean } => !!p && p.active);
        return {
          ...e,
          coachCandidates: candidates.map((p) => ({ id: p.id, fullName: p.fullName })),
          history: history.filter((h) => h.enrollmentId === e.id).map((h) => ({ toState: h.toState, label: stateLabel(h.toState), at: h.at.toISOString(), reason: h.reason ? (LIFECYCLE_REASON_LABELS[h.reason] ?? (/^[a-z_]+\.[a-z_]+$/.test(h.reason) ? null : h.reason)) : null })),
          coachHistory: assignments
            .filter((a) => a.enrollmentId === e.id)
            .map((a) => ({ coach: this.person(ctx.people, a.coachUserId), from: a.fromAt.toISOString(), until: a.untilAt?.toISOString() ?? null, by: a.assignedById ? this.person(ctx.people, a.assignedById) : null })),
          graduation: ((g) => (g ? { summary: g.summary, internalNote: g.internalNote, at: g.at.toISOString(), by: graduators.get(g.actorId)?.fullName ?? '—' } : null))(graduations.find((g) => g.enrollmentId === e.id)),
          canGraduate: e.level === 'accepted' && e.subStatus === 'active',
        };
      }),
    };
  }

  /** Replaces the coaches tagged to an enrollment. Removed tags end (history), new ones start now. */
  async setCoaches(actor: Actor, enrollmentId: string, input: { coachIds: string[]; expectedUpdatedAt: string }) {
    await this.access.require(actor.id, 'companies.manage');
    const e = await this.prisma.client.enrollment.findUnique({ where: { id: enrollmentId }, include: { coaches: { where: { untilAt: null } } } });
    if (!e) throw new NotFoundException('این عضویت پیدا نشد.');
    if (!canTagCoaches(e.level as LifecycleLevel, e.subStatus as LifecycleSubStatus)) throw new BadRequestException('کوچ فقط به شرکت متقاضی یا شرکت‌کننده‌ی فعال تگ می‌شود.');
    const program = await this.programs.adminSummary(e.programId);
    const allowed = new Set(program?.staff.filter((s) => s.role === 'coach').map((s) => s.userId) ?? []);
    const wanted = [...new Set(input.coachIds)];
    const people = await this.users.basics(wanted);
    const invalid = wanted.filter((id) => !allowed.has(id) || !people.get(id)?.active);
    if (invalid.length) throw new BadRequestException({ message: 'فقط کوچ‌های فعالِ همین برنامه را می‌توان تگ کرد.', fields: { coachIds: 'فقط کوچ‌های فعالِ همین برنامه را می‌توان تگ کرد.' } });
    const current = e.coaches.map((c) => c.coachUserId);
    const added = wanted.filter((id) => !current.includes(id));
    const removed = current.filter((id) => !wanted.includes(id));
    if (added.length || removed.length) {
      await this.prisma.client.$transaction(async (tx) => {
        const { count } = await tx.enrollment.updateMany({ where: { id: enrollmentId, updatedAt: new Date(input.expectedUpdatedAt) }, data: { updatedAt: new Date() } });
        if (count === 0) throw new ConflictException({ statusCode: 409, message: STALE, code: 'stale' });
        const now = new Date();
        if (removed.length) await tx.coachAssignment.updateMany({ where: { enrollmentId, coachUserId: { in: removed }, untilAt: null }, data: { untilAt: now } });
        if (added.length) await tx.coachAssignment.createMany({ data: added.map((coachUserId) => ({ enrollmentId, coachUserId, assignedById: actor.id, fromAt: now })) });
      });
      await this.audit.record({ actorId: actor.id, action: 'enrollment.coaches_changed', entityType: 'company', entityId: e.companyId, ip: actor.ip, data: { enrollmentId, programId: e.programId, added, removed } });
    }
    return this.detail(e.companyId);
  }

  /**
   * Confirms graduation (Company §16, P-53): accepted:active → accepted:graduated, with the final summary the company
   * sees and an internal note it never sees. Records stay; operational modules turn read-only through the lifecycle.
   */
  async graduate(actor: Actor, enrollmentId: string, input: GraduateInput) {
    await this.access.require(actor.id, 'companies.manage');
    const e = await this.prisma.client.enrollment.findUnique({ where: { id: enrollmentId } });
    if (!e) throw new NotFoundException('این عضویت پیدا نشد.');
    if (e.level !== 'accepted' || e.subStatus !== 'active') throw new BadRequestException({ message: e.subStatus === 'graduated' ? 'این شرکت پیش‌تر فارغ‌التحصیل شده است.' : 'فقط شرکت‌کننده‌ی فعال برنامه فارغ‌التحصیل می‌شود.', code: 'not_participant' });
    const at = new Date();
    await this.prisma.client.$transaction(async (tx) => {
      const { count } = await tx.enrollment.updateMany({ where: { id: enrollmentId, updatedAt: new Date(input.expectedUpdatedAt), level: 'accepted', subStatus: 'active' }, data: { subStatus: 'graduated', graduatedAt: at } });
      if (count === 0) throw new ConflictException({ statusCode: 409, message: STALE, code: 'stale' });
      await tx.lifecycleHistory.create({ data: { enrollmentId, fromState: 'accepted:active', toState: 'accepted:graduated', actorId: actor.id, reason: GRADUATION_REASON, at } });
      await tx.graduationRecord.create({ data: { enrollmentId, summary: input.summary, internalNote: input.internalNote, actorId: actor.id, at } });
    });
    await this.audit.record({ actorId: actor.id, action: 'enrollment.graduated', entityType: 'company', entityId: e.companyId, ip: actor.ip, data: { enrollmentId, programId: e.programId } });
    return this.detail(e.companyId);
  }

  // ── helpers ──────────────────────────────────────────────────────────────

  private async context(rows: CompanyRecord[], extraPeople: string[] = []) {
    const ids = rows.flatMap((c) => [...c.members.filter((m) => m.memberRole === 'owner').map((m) => m.userId), ...c.enrollments.flatMap((e) => e.coaches.map((a) => a.coachUserId))]);
    const [people, titles] = await Promise.all([this.users.basics([...ids, ...extraPeople]), this.programs.titles(rows.flatMap((c) => c.enrollments.map((e) => e.programId)))]);
    return { people, titles };
  }

  private person(people: Map<string, { id: string; fullName: string }>, id: string): PersonRef {
    const p = people.get(id);
    return { id, fullName: p?.fullName ?? 'کاربر حذف‌شده' };
  }

  private row(c: CompanyRecord, ctx: { people: Map<string, { id: string; fullName: string }>; titles: Map<string, string> }): AdminCompanyRow {
    const owner = c.members.find((m) => m.memberRole === 'owner');
    return {
      id: c.id,
      name: c.name,
      sector: c.sector,
      owner: owner ? this.person(ctx.people, owner.userId) : null,
      memberCount: c.members.length,
      createdAt: c.createdAt.toISOString(),
      enrollments: c.enrollments.map(
        (e): EnrollmentSummary => ({
          id: e.id,
          programId: e.programId,
          programTitle: ctx.titles.get(e.programId) ?? 'برنامه‌ی حذف‌شده',
          level: e.level as LifecycleLevel,
          subStatus: e.subStatus as LifecycleSubStatus,
          coaches: e.coaches.map((a) => this.person(ctx.people, a.coachUserId)),
          updatedAt: e.updatedAt.toISOString(),
        }),
      ),
    };
  }
}
