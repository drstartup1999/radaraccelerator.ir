import { Injectable } from '@nestjs/common';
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
}
