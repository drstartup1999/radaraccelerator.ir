import { BadRequestException, Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query, Req, Res, StreamableFile } from '@nestjs/common';
import {
  PARTNER_REQUEST_STATUSES,
  partnerCategorySchema,
  partnerRequestSchema,
  partnerRequestUpdateSchema,
  partnerSchema,
  type AdminPartnersView,
  type AdminPartnerView,
  type CompanyPartnersView,
  type PartnerCategoryView,
  type PartnerRequestRow,
  type PartnerRequestStatus,
  type PartnerRequestView,
  type PartnerView,
} from '@radar/contracts';
import type { Response } from 'express';
import { z } from 'zod';
import { clientIp, CurrentUser, type RadarRequest, type SessionUser } from '../../core/http.js';
import { AccessService } from '../access/access.service.js';
import { RequireCapability } from '../access/capability.guard.js';
import { sendStored } from '../files/send.js';
import { PartnersService, type Actor } from './partners.service.js';

const actor = (user: SessionUser, req: RadarRequest): Actor => ({ id: user.id, ip: clientIp(req) });
const rawBody = (req: RadarRequest) => {
  const body = (req as unknown as { body: unknown }).body;
  if (!Buffer.isBuffer(body)) throw new BadRequestException({ message: 'فایل دریافت نشد.', code: 'empty' });
  return body;
};
const UUID = /^[0-9a-f-]{36}$/i;
const categoryUpdateSchema = z.object({ name: partnerCategorySchema.shape.name.optional(), archived: z.boolean().optional() });

/**
 * Admin › Companies & CRM › Partners (P-50). Reading needs companies.view (the nav capability); changing
 * partners and categories and handling requests needs companies.manage.
 */
@Controller('admin/partners')
@RequireCapability('admin.companies')
export class AdminPartnersController {
  constructor(
    private readonly partners: PartnersService,
    private readonly access: AccessService,
  ) {}

  @Get()
  list(@CurrentUser() user: SessionUser): Promise<AdminPartnersView> {
    return this.partners.adminList(user.id);
  }

  @Post('categories')
  async createCategory(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Body({ schema: partnerCategorySchema }) body: z.output<typeof partnerCategorySchema>): Promise<PartnerCategoryView[]> {
    await this.access.require(user.id, 'companies.manage');
    return this.partners.createCategory(actor(user, req), body.name);
  }

  @Put('categories/:id')
  async updateCategory(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: categoryUpdateSchema }) body: z.output<typeof categoryUpdateSchema>): Promise<PartnerCategoryView[]> {
    await this.access.require(user.id, 'companies.manage');
    return this.partners.updateCategory(actor(user, req), id, body);
  }

  @Get('requests')
  requests(@Query('status') status?: string): Promise<PartnerRequestRow[]> {
    const s = status === 'open' || (PARTNER_REQUEST_STATUSES as readonly string[]).includes(status ?? '') ? (status as PartnerRequestStatus | 'open') : undefined;
    return this.partners.adminRequests(s);
  }

  @Get('requests/:id')
  async request(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string): Promise<PartnerRequestView> {
    return this.partners.detail(id, undefined, await this.access.can(user.id, 'companies.manage'));
  }

  @Post('requests/:id')
  @HttpCode(200)
  async updateRequest(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: partnerRequestUpdateSchema }) body: z.output<typeof partnerRequestUpdateSchema>): Promise<PartnerRequestView> {
    await this.access.require(user.id, 'companies.manage');
    return this.partners.updateRequest(actor(user, req), id, body);
  }

  @Post()
  async create(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Body({ schema: partnerSchema }) body: z.output<typeof partnerSchema>): Promise<AdminPartnerView> {
    await this.access.require(user.id, 'companies.manage');
    return this.partners.create(actor(user, req), body);
  }

  @Get(':id')
  detail(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string): Promise<AdminPartnerView> {
    return this.partners.adminDetail(user.id, id);
  }

  @Put(':id')
  async update(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: partnerSchema }) body: z.output<typeof partnerSchema>): Promise<AdminPartnerView> {
    await this.access.require(user.id, 'companies.manage');
    return this.partners.update(actor(user, req), id, body);
  }

  /** Raw image body (application/octet-stream); the file name in the query string. */
  @Post(':id/logo')
  @HttpCode(200)
  async setLogo(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Query('name') name: string): Promise<AdminPartnerView> {
    await this.access.require(user.id, 'companies.manage');
    return this.partners.setLogo(actor(user, req), id, { name: String(name ?? 'logo'), body: rawBody(req) });
  }

  @Post(':id/logo/remove')
  @HttpCode(200)
  async removeLogo(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string): Promise<AdminPartnerView> {
    await this.access.require(user.id, 'companies.manage');
    return this.partners.setLogo(actor(user, req), id, null);
  }

  @Get(':id/logo')
  async logo(@Param('id', ParseUUIDPipe) id: string, @Res({ passthrough: true }) res: Response): Promise<StreamableFile> {
    return sendStored(res, await this.partners.logo(id));
  }
}

/**
 * Company › Communication & mentoring › Partners (Company §13.5). The directory and new requests are for
 * participants (active); applicants and graduates (limited) read their earlier requests only.
 */
@Controller('workspace/company/partners')
export class CompanyPartnersController {
  constructor(private readonly partners: PartnersService) {}

  @RequireCapability('company.communication', 'limited')
  @Get()
  async list(@CurrentUser() user: SessionUser, @Query('q') q?: string, @Query('category') category?: string, @Query('country') country?: string): Promise<CompanyPartnersView> {
    return this.partners.companyDirectory(await this.partners.companyViewer(user.id), { q: q?.slice(0, 80), category: category && UUID.test(category) ? category : undefined, country: country?.slice(0, 60) });
  }

  @RequireCapability('company.communication')
  @Post('requests')
  async request(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Body({ schema: partnerRequestSchema }) body: z.output<typeof partnerRequestSchema>): Promise<PartnerRequestView> {
    return this.partners.request(await this.partners.companyViewer(user.id), actor(user, req), body);
  }

  @RequireCapability('company.communication', 'limited')
  @Get('requests/:id')
  async detail(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string): Promise<PartnerRequestView> {
    const v = await this.partners.companyViewer(user.id);
    return this.partners.detail(id, { companyId: v.companyId });
  }

  @RequireCapability('company.communication')
  @Get(':id')
  async partner(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string): Promise<PartnerView & { requests: PartnerRequestRow[] }> {
    return this.partners.companyPartner(await this.partners.companyViewer(user.id), id);
  }

  @RequireCapability('company.communication')
  @Get(':id/logo')
  async logo(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string, @Res({ passthrough: true }) res: Response): Promise<StreamableFile> {
    return sendStored(res, await this.partners.logo(id, await this.partners.companyViewer(user.id)));
  }
}
