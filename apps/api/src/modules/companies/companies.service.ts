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
}

@Module({ providers: [CompaniesService], exports: [CompaniesService] })
export class CompaniesModule {}
