import { Injectable, Module } from '@nestjs/common';
import type { Prisma } from '@radar/db';
import { PrismaService } from '../../core/prisma.service.js';

/**
 * Public service of the companies module: the only way other modules create or read companies.
 * Takes an optional transaction so callers can compose it with their own writes.
 */
@Injectable()
export class CompaniesService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Creates a company with the user as its owner. No enrollment is created, so the company
   * starts at lifecycle level 1 (registered) until it applies to a program.
   */
  async createWithOwner(tx: Prisma.TransactionClient, input: { ownerId: string; name: string }) {
    const company = await tx.company.create({ data: { name: input.name }, select: { id: true, name: true } });
    await tx.companyMember.create({ data: { companyId: company.id, userId: input.ownerId, memberRole: 'owner' } });
    return company;
  }

  /** The company each user is an active member of (first one, for lists). */
  async membershipsFor(userIds: string[]): Promise<Map<string, { id: string; name: string }>> {
    const rows = await this.prisma.client.companyMember.findMany({
      where: { userId: { in: userIds }, inviteStatus: 'active' },
      select: { userId: true, company: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'asc' },
    });
    const out = new Map<string, { id: string; name: string }>();
    for (const r of rows) if (!out.has(r.userId)) out.set(r.userId, r.company);
    return out;
  }

  /** Every company by name, for pickers (e.g. a discount code for one company). */
  async directory(): Promise<{ id: string; name: string }[]> {
    return this.prisma.client.company.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' }, take: 2000 });
  }

  /** Names of several companies. */
  async names(ids: readonly string[]): Promise<Map<string, string>> {
    if (!ids.length) return new Map();
    const rows = await this.prisma.client.company.findMany({ where: { id: { in: [...new Set(ids)] } }, select: { id: true, name: true } });
    return new Map(rows.map((r) => [r.id, r.name]));
  }

  /** Companies enrolled in these programs (null = any program), with their programs, by name. */
  async enrolled(programIds: string[] | null): Promise<{ id: string; name: string; programIds: string[] }[]> {
    if (programIds && !programIds.length) return [];
    const rows = await this.prisma.client.enrollment.findMany({
      where: programIds ? { programId: { in: programIds } } : {},
      select: { programId: true, company: { select: { id: true, name: true } } },
    });
    const out = new Map<string, { id: string; name: string; programIds: string[] }>();
    for (const r of rows) {
      const c = out.get(r.company.id) ?? { id: r.company.id, name: r.company.name, programIds: [] };
      c.programIds.push(r.programId);
      out.set(c.id, c);
    }
    return [...out.values()].sort((a, b) => a.name.localeCompare(b.name, 'fa'));
  }

  /** Active members of these companies. */
  async members(companyIds: readonly string[]): Promise<{ userId: string; companyId: string }[]> {
    if (!companyIds.length) return [];
    return this.prisma.client.companyMember.findMany({ where: { companyId: { in: [...new Set(companyIds)] }, inviteStatus: 'active' }, select: { userId: true, companyId: true } });
  }

  /**
   * The company's accepted enrollment (participant or graduated), optionally only in these programs; null when it
   * has none. `since` is when the company became a participant.
   */
  async participation(companyId: string, programIds?: readonly string[]): Promise<{ enrollmentId: string; companyId: string; programId: string; graduated: boolean; since: Date } | null> {
    const e = await this.prisma.client.enrollment.findFirst({
      where: { companyId, level: 'accepted', subStatus: { in: ['active', 'graduated'] }, ...(programIds ? { programId: { in: [...programIds] } } : {}) },
      orderBy: [{ subStatus: 'asc' }, { updatedAt: 'desc' }],
    });
    if (!e) return null;
    const h = await this.prisma.client.lifecycleHistory.findFirst({ where: { enrollmentId: e.id, toState: { startsWith: 'accepted:' } }, orderBy: { at: 'asc' }, select: { at: true } });
    return { enrollmentId: e.id, companyId, programId: e.programId, graduated: e.subStatus === 'graduated', since: h?.at ?? e.createdAt };
  }

  /** What a mentor of an active mentorship may know of a company (Mentor §3.2): basics and team, no contact details. */
  /** Coaches the admin currently tags to this enrollment's team (D-05, P-27). */
  async taggedCoaches(enrollmentId: string): Promise<string[]> {
    const rows = await this.prisma.client.coachAssignment.findMany({ where: { enrollmentId, untilAt: null }, select: { coachUserId: true }, orderBy: { fromAt: 'asc' } });
    return rows.map((r) => r.coachUserId);
  }

  /** Billing details for financial documents (a snapshot is kept on each order, P-57). */
  async billing(companyId: string): Promise<{ companyName: string; nationalId: string | null; registrationNo: string | null; city: string | null; contactPhone: string | null } | null> {
    const c = await this.prisma.client.company.findUnique({ where: { id: companyId }, select: { name: true, profile: true } });
    if (!c) return null;
    const p = (c.profile ?? {}) as { nationalId?: string | null; registrationNo?: string | null; city?: string | null; phone?: string | null };
    return { companyName: c.name, nationalId: p.nationalId ?? null, registrationNo: p.registrationNo ?? null, city: p.city ?? null, contactPhone: p.phone ?? null };
  }

  async briefing(companyId: string): Promise<{ name: string; sector: string | null; city: string | null; products: string | null; exportStatus: string | null; team: { userId: string; title: string | null }[] } | null> {
    const c = await this.prisma.client.company.findUnique({ where: { id: companyId }, include: { members: { where: { inviteStatus: 'active' }, select: { userId: true, title: true }, orderBy: { createdAt: 'asc' } } } });
    if (!c) return null;
    const p = (c.profile ?? {}) as { city?: string | null; products?: string | null; exportStatus?: string | null };
    return { name: c.name, sector: c.sector, city: p.city ?? null, products: p.products ?? null, exportStatus: p.exportStatus ?? null, team: c.members };
  }

  /** Companies taking part now (accepted, not graduated) in these programs, by name. */
  async participants(programIds: readonly string[]): Promise<{ id: string; name: string; programId: string }[]> {
    if (!programIds.length) return [];
    const rows = await this.prisma.client.enrollment.findMany({ where: { programId: { in: [...programIds] }, level: 'accepted', subStatus: 'active' }, select: { programId: true, company: { select: { id: true, name: true } } } });
    return rows.map((r) => ({ id: r.company.id, name: r.company.name, programId: r.programId })).sort((a, b) => a.name.localeCompare(b.name, 'fa'));
  }

  /**
   * Every enrollment with its company, newest first, for the report builder and for other modules' report
   * sources (P-63). `position` is the lifecycle position the workspaces gate on, or rejected / withdrawn.
   */
  async enrollmentRows(limit: number): Promise<EnrollmentRow[]> {
    const rows = await this.prisma.client.enrollment.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: {
        company: { select: { id: true, name: true, nationalId: true, sector: true, profile: true, createdAt: true, _count: { select: { members: { where: { inviteStatus: 'active' } } } } } },
        coaches: { where: { untilAt: null }, select: { coachUserId: true } },
      },
    });
    return rows.map((e) => {
      const p = (e.company.profile ?? {}) as { city?: string | null };
      const position: EnrollmentRow['position'] =
        e.subStatus === 'rejected' || e.subStatus === 'withdrawn' ? e.subStatus
          : e.level === 'accepted' ? (e.subStatus === 'graduated' ? 'graduated' : 'participant')
          : e.level;
      return {
        enrollmentId: e.id,
        companyId: e.company.id,
        companyName: e.company.name,
        nationalId: e.company.nationalId,
        sector: e.company.sector,
        city: p.city ?? null,
        companyCreatedAt: e.company.createdAt,
        programId: e.programId,
        position,
        enrolledAt: e.createdAt,
        updatedAt: e.updatedAt,
        graduatedAt: e.graduatedAt,
        members: e.company._count.members,
        coachIds: e.coaches.map((c) => c.coachUserId),
      };
    });
  }

  /** Companies a user is an active member of. */
  async companiesOf(userId: string): Promise<string[]> {
    const rows = await this.prisma.client.companyMember.findMany({ where: { userId, inviteStatus: 'active' }, select: { companyId: true } });
    return rows.map((r) => r.companyId);
  }
}

export interface EnrollmentRow {
  enrollmentId: string;
  companyId: string;
  companyName: string;
  nationalId: string | null;
  sector: string | null;
  city: string | null;
  companyCreatedAt: Date;
  programId: string;
  position: 'registered' | 'applicant' | 'participant' | 'graduated' | 'rejected' | 'withdrawn';
  enrolledAt: Date;
  updatedAt: Date;
  graduatedAt: Date | null;
  members: number;
  coachIds: string[];
}

@Module({ providers: [CompaniesService], exports: [CompaniesService] })
export class CompaniesModule {}
