import { Injectable } from '@nestjs/common';
import { Prisma } from '@radar/db';
import { PrismaService } from '../../core/prisma.service.js';
import { AccessService } from '../access/access.service.js';
import { CompaniesService } from '../companies/companies.service.js';

export type RegistrationOutcome =
  | { kind: 'created'; userId: string; companyId: string }
  | { kind: 'existing'; userId: string }
  | { kind: 'inactive' };

/**
 * Company sign-up: one user, the company role, and a company the user owns, in one transaction.
 * A number that already has an account is never changed; the caller signs it in instead.
 */
@Injectable()
export class RegistrationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly companies: CompaniesService,
  ) {}

  async register(input: { mobile: string; fullName: string; companyName: string }): Promise<RegistrationOutcome> {
    const existing = await this.findExisting(input.mobile);
    if (existing) return existing;
    try {
      return await this.prisma.client.$transaction(async (tx) => {
        const user = await tx.user.create({ data: { mobile: input.mobile, fullName: input.fullName }, select: { id: true } });
        await this.access.grantRole(tx, user.id, 'company_member');
        const company = await this.companies.createWithOwner(tx, { ownerId: user.id, name: input.companyName });
        return { kind: 'created' as const, userId: user.id, companyId: company.id };
      });
    } catch (e) {
      // Two sign-ups for the same number at once: the other one won, so treat it as existing.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        const raced = await this.findExisting(input.mobile);
        if (raced) return raced;
      }
      throw e;
    }
  }

  private async findExisting(mobile: string): Promise<RegistrationOutcome | null> {
    const user = await this.prisma.client.user.findUnique({ where: { mobile }, select: { id: true, status: true } });
    if (!user) return null;
    return user.status === 'active' ? { kind: 'existing', userId: user.id } : { kind: 'inactive' };
  }
}
