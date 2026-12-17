import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { DEFAULT_BRAND_TOKENS, type BrandInput, type BrandTokens } from '@radar/contracts';
import { Public } from '../../core/http.js';
import { PrismaService } from '../../core/prisma.service.js';

/** Public service of the branding module: the one row of brand settings (Admin spec §7.4). */
@Injectable()
export class BrandingService {
  constructor(private readonly prisma: PrismaService) {}

  async tokens(): Promise<BrandTokens | null> {
    const row = await this.prisma.client.brandSetting.findUnique({ where: { id: 'default' } });
    return (row?.tokens as unknown as BrandTokens) ?? null;
  }

  fallback(): BrandTokens {
    return DEFAULT_BRAND_TOKENS;
  }

  async row(): Promise<{ tokens: BrandTokens; updatedAt: Date; updatedBy: string | null } | null> {
    const row = await this.prisma.client.brandSetting.findUnique({ where: { id: 'default' } });
    return row ? { tokens: { ...DEFAULT_BRAND_TOKENS, ...(row.tokens as object) } as BrandTokens, updatedAt: row.updatedAt, updatedBy: row.updatedBy } : null;
  }

  /**
   * Saves the editable tokens; logo files are kept as they are (they change only through the files
   * module, never by recolouring). Returns null when someone else saved in between.
   */
  async save(input: BrandInput, actorId: string, expectedUpdatedAt: string | null): Promise<true | null> {
    const current = await this.row();
    if ((current?.updatedAt.toISOString() ?? null) !== expectedUpdatedAt) return null;
    const tokens = { ...(current?.tokens ?? DEFAULT_BRAND_TOKENS), ...input } as BrandTokens;
    if (!current) {
      await this.prisma.client.brandSetting.create({ data: { id: 'default', tokens: tokens as object, updatedBy: actorId } });
      return true;
    }
    const { count } = await this.prisma.client.brandSetting.updateMany({ where: { id: 'default', updatedAt: current.updatedAt }, data: { tokens: tokens as object, updatedBy: actorId } });
    return count ? true : null;
  }
}

@Controller('branding')
export class BrandingController {
  constructor(private readonly branding: BrandingService) {}

  /** Public: every page (including the public site) renders with these tokens. */
  @Public()
  @Get()
  get(): Promise<BrandTokens | null> {
    return this.branding.tokens();
  }
}

@Module({ controllers: [BrandingController], providers: [BrandingService], exports: [BrandingService] })
export class BrandingModule {}
