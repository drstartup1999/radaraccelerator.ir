import { Controller, Get, Injectable, Module } from '@nestjs/common';
import type { BrandTokens } from '@radar/contracts';
import { Public } from '../../core/http.js';
import { PrismaService } from '../../core/prisma.service.js';

@Injectable()
export class BrandingService {
  constructor(private readonly prisma: PrismaService) {}

  async tokens(): Promise<BrandTokens | null> {
    const row = await this.prisma.client.brandSetting.findUnique({ where: { id: 'default' } });
    return (row?.tokens as unknown as BrandTokens) ?? null;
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
