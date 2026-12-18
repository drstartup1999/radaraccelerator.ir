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

  /** Companies a user is an active member of. */
  async companiesOf(userId: string): Promise<string[]> {
    const rows = await this.prisma.client.companyMember.findMany({ where: { userId, inviteStatus: 'active' }, select: { companyId: true } });
    return rows.map((r) => r.companyId);
  }
}

@Module({ providers: [CompaniesService], exports: [CompaniesService] })
export class CompaniesModule {}
