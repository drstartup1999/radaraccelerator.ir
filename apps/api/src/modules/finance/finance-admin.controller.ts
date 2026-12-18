import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put, Req } from '@nestjs/common';
import {
  chargesSaveSchema,
  discountCodeSchema,
  gatewaySaveSchema,
  offeringSaveSchema,
  type AdminDiscountsView,
  type DiscountCodeRow,
  type FinanceOverview,
  type FinancePricingView,
  type FinanceSettingsView,
} from '@radar/contracts';
import type { z } from 'zod';
import { clientIp, CurrentUser, type RadarRequest, type SessionUser } from '../../core/http.js';
import { AccessService } from '../access/access.service.js';
import { RequireCapability } from '../access/capability.guard.js';
import { FinanceAdminService, type Actor } from './finance-admin.service.js';

const actor = (user: SessionUser, req: RadarRequest): Actor => ({ id: user.id, ip: clientIp(req) });

/**
 * Admin › Finance & Payments (7.1a, P-56). Reading needs finance.view (the nav capability); prices and discount
 * codes need finance.manage; tax/charges and the payment gateway need the sensitive finance.configure.
 */
@Controller('admin/finance')
@RequireCapability('admin.finance')
export class FinanceAdminController {
  constructor(
    private readonly finance: FinanceAdminService,
    private readonly access: AccessService,
  ) {}

  private async flags(userId: string) {
    const [canManage, canConfigure] = await Promise.all([this.access.can(userId, 'finance.manage'), this.access.can(userId, 'finance.configure')]);
    return { canManage, canConfigure };
  }

  @Get()
  async overview(@CurrentUser() user: SessionUser): Promise<FinanceOverview> {
    return this.finance.overview(await this.flags(user.id));
  }

  @Get('pricing')
  async pricing(@CurrentUser() user: SessionUser): Promise<FinancePricingView> {
    return this.finance.pricing(await this.access.can(user.id, 'finance.manage'));
  }

  @Put('pricing/:courseId')
  async savePrice(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('courseId', ParseUUIDPipe) courseId: string, @Body({ schema: offeringSaveSchema }) body: z.output<typeof offeringSaveSchema>): Promise<FinancePricingView> {
    await this.access.require(user.id, 'finance.manage');
    return this.finance.savePrice(actor(user, req), courseId, body);
  }

  @Get('settings')
  async settings(@CurrentUser() user: SessionUser): Promise<FinanceSettingsView> {
    return this.finance.settings(await this.access.can(user.id, 'finance.configure'));
  }

  @Put('settings/charges')
  async saveCharges(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Body({ schema: chargesSaveSchema }) body: z.output<typeof chargesSaveSchema>): Promise<FinanceSettingsView> {
    await this.access.require(user.id, 'finance.configure');
    return this.finance.saveCharges(actor(user, req), body);
  }

  @Put('settings/gateway')
  async saveGateway(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Body({ schema: gatewaySaveSchema }) body: z.output<typeof gatewaySaveSchema>): Promise<FinanceSettingsView> {
    await this.access.require(user.id, 'finance.configure');
    return this.finance.saveGateway(actor(user, req), body);
  }

  @Get('discounts')
  async discounts(@CurrentUser() user: SessionUser): Promise<AdminDiscountsView> {
    return this.finance.discounts(await this.access.can(user.id, 'finance.manage'));
  }

  @Get('discounts/:id')
  discount(@Param('id', ParseUUIDPipe) id: string): Promise<DiscountCodeRow> {
    return this.finance.one(id);
  }

  @Post('discounts')
  async createDiscount(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Body({ schema: discountCodeSchema }) body: z.output<typeof discountCodeSchema>): Promise<DiscountCodeRow> {
    await this.access.require(user.id, 'finance.manage');
    return this.finance.createDiscount(actor(user, req), body);
  }

  @Put('discounts/:id')
  async updateDiscount(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: discountCodeSchema }) body: z.output<typeof discountCodeSchema>): Promise<DiscountCodeRow> {
    await this.access.require(user.id, 'finance.manage');
    return this.finance.updateDiscount(actor(user, req), id, body);
  }
}
