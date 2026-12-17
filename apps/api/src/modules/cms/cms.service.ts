import { Injectable } from '@nestjs/common';
import { DEFAULT_HOME_CONTENT, homeContentSchema, type FaqItem, type HomeContent, type HomePayload } from '@radar/contracts';
import { PrismaService } from '../../core/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';

const HOME = 'home';

/** Public service of the cms module. Other modules use this, never the cms tables. */
@Injectable()
export class CmsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async home(): Promise<HomePayload> {
    const [block, faq] = await Promise.all([
      this.prisma.client.contentBlock.findUnique({ where: { key: HOME } }),
      this.prisma.client.faqItem.findMany({ where: { published: true, showOnHome: true }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }], take: 6 }),
    ]);
    // Stored data is re-validated; a block that no longer matches the schema falls back to defaults instead of breaking the site.
    const parsed = block ? homeContentSchema.safeParse(block.data) : null;
    return {
      content: parsed?.success ? parsed.data : DEFAULT_HOME_CONTENT,
      faq: faq.map((f): FaqItem => ({ id: f.id, question: f.question, answer: f.answer })),
      version: parsed?.success ? block!.version : 0,
    };
  }

  /**
   * Saves a new version of the home content. The previous version is kept in content_block_versions,
   * and `expectedVersion` prevents two editors from silently overwriting each other.
   */
  async saveHome(content: HomeContent, expectedVersion: number, actorId: string): Promise<{ version: number } | { conflict: number }> {
    return this.prisma.client.$transaction(async (tx) => {
      const current = await tx.contentBlock.findUnique({ where: { key: HOME } });
      const currentVersion = current?.version ?? 0;
      if (currentVersion !== expectedVersion) return { conflict: currentVersion };
      const version = currentVersion + 1;
      await tx.contentBlock.upsert({
        where: { key: HOME },
        create: { key: HOME, data: content, version, updatedBy: actorId },
        update: { data: content, version, updatedBy: actorId },
      });
      await tx.contentBlockVersion.create({ data: { key: HOME, version, data: content, createdBy: actorId } });
      await this.audit.record({ actorId, action: 'content.published', entityType: 'content_block', entityId: HOME, data: { version } });
      return { version };
    });
  }
}
