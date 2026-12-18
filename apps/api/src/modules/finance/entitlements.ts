import { Injectable, Module } from '@nestjs/common';
import { PrismaService } from '../../core/prisma.service.js';

/**
 * Public read service of finance for other modules (learning): what a company has paid for and may use (P-57).
 * Its own module with no imports, so learning can depend on it without a cycle.
 */
@Injectable()
export class EntitlementsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Courses the company owns through a paid order (not revoked by a refund). */
  async courseIds(companyId: string): Promise<string[]> {
    const rows = await this.prisma.client.entitlement.findMany({ where: { companyId, revokedAt: null, courseId: { not: null } }, select: { courseId: true } });
    return [...new Set(rows.map((r) => r.courseId!))];
  }
}

@Module({ providers: [EntitlementsService], exports: [EntitlementsService] })
export class FinanceEntitlementsModule {}
