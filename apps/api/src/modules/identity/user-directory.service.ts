import { Injectable } from '@nestjs/common';
import type { Prisma } from '@radar/db';
import { PrismaService } from '../../core/prisma.service.js';

export interface UserBasics {
  id: string;
  fullName: string;
  active: boolean;
}

/** Public service of identity for other modules: names and status of accounts, never contact details. */
@Injectable()
export class UserDirectoryService {
  constructor(private readonly prisma: PrismaService) {}

  async basics(ids: readonly string[]): Promise<Map<string, UserBasics>> {
    if (!ids.length) return new Map();
    const rows = await this.prisma.client.user.findMany({ where: { id: { in: [...new Set(ids)] } }, select: { id: true, fullName: true, status: true } });
    return new Map(rows.map((u) => [u.id, { id: u.id, fullName: u.fullName, active: u.status === 'active' }]));
  }

  /** Name and mobile, for admin pages that show how to reach someone. */
  async contacts(ids: readonly string[]): Promise<Map<string, UserBasics & { mobile: string }>> {
    if (!ids.length) return new Map();
    const rows = await this.prisma.client.user.findMany({ where: { id: { in: [...new Set(ids)] } }, select: { id: true, fullName: true, status: true, mobile: true } });
    return new Map(rows.map((u) => [u.id, { id: u.id, fullName: u.fullName, active: u.status === 'active', mobile: u.mobile }]));
  }

  /** Where notifications can reach these users by SMS and email (7.4b); email is optional. */
  async channels(ids: readonly string[]): Promise<Map<string, { mobile: string; email: string | null }>> {
    if (!ids.length) return new Map();
    const rows = await this.prisma.client.user.findMany({ where: { id: { in: [...new Set(ids)] }, status: 'active' }, select: { id: true, mobile: true, email: true } });
    return new Map(rows.map((u) => [u.id, { mobile: u.mobile, email: u.email }]));
  }

  /** Which of these users have ever signed in (a team member added by the owner may not have yet). */
  async signedIn(ids: readonly string[]): Promise<Set<string>> {
    if (!ids.length) return new Set();
    const rows = await this.prisma.client.session.findMany({ where: { userId: { in: [...new Set(ids)] } }, select: { userId: true }, distinct: ['userId'] });
    return new Set(rows.map((r) => r.userId));
  }

  /**
   * The account for this mobile number, created (active, no roles) if there is none, so a company owner
   * can add a team member who then signs in with a one-time code. Never changes an existing account.
   */
  async findOrCreate(tx: Prisma.TransactionClient, input: { mobile: string; fullName: string }): Promise<{ id: string; fullName: string; active: boolean; created: boolean }> {
    const found = await tx.user.findUnique({ where: { mobile: input.mobile }, select: { id: true, fullName: true, status: true } });
    if (found) return { id: found.id, fullName: found.fullName, active: found.status === 'active', created: false };
    const user = await tx.user.create({ data: { mobile: input.mobile, fullName: input.fullName }, select: { id: true, fullName: true } });
    return { ...user, active: true, created: true };
  }
}
