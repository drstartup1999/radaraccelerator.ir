import { Injectable, Module } from '@nestjs/common';
import type { Prisma } from '@radar/db';

/**
 * Public service of the companies module: the only way other modules create or read companies.
 * Takes an optional transaction so callers can compose it with their own writes.
 */
@Injectable()
export class CompaniesService {
  /**
   * Creates a company with the user as its owner. No enrollment is created, so the company
   * starts at lifecycle level 1 (registered) until it applies to a program.
   */
  async createWithOwner(tx: Prisma.TransactionClient, input: { ownerId: string; name: string }) {
    const company = await tx.company.create({ data: { name: input.name }, select: { id: true, name: true } });
    await tx.companyMember.create({ data: { companyId: company.id, userId: input.ownerId, memberRole: 'owner' } });
    return company;
  }
}

@Module({ providers: [CompaniesService], exports: [CompaniesService] })
export class CompaniesModule {}
