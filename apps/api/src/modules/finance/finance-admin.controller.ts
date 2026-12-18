import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query, Req, Res } from '@nestjs/common';
import {
  financeExportQuerySchema,
  financeReportQuerySchema,
  type FinanceReport,
  adminOrderQuerySchema,
  adminPaymentQuerySchema,
  refundSchema,
  type AdminOrderView,
  type AdminOrdersPage,
  type AdminPaymentsPage,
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
import type { Response } from 'express';
import type { z } from 'zod';
import { clientIp, CurrentUser, type RadarRequest, type SessionUser } from '../../core/http.js';
import { AccessService } from '../access/access.service.js';
import { RequireCapability } from '../access/capability.guard.js';
import { FinanceAdminService, type Actor } from './finance-admin.service.js';
import { OrdersAdminService } from './orders-admin.service.js';
import { FinanceReportsService } from './reports.service.js';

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
    private readonly orders: OrdersAdminService,
    private readonly reports: FinanceReportsService,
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

  // ─── Orders, transactions and refunds (7.1c, P-58) ───────────────────────

  @Get('orders')
  ordersList(@Query({ schema: adminOrderQuerySchema }) query: z.output<typeof adminOrderQuerySchema>): Promise<AdminOrdersPage> {
    return this.orders.list(query);
  }

  @Get('orders/:id')
  async order(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string): Promise<AdminOrderView> {
    return this.orders.detail(id, await this.access.can(user.id, 'finance.refund'));
  }

  @Post('orders/:id/payments/:paymentId/refund')
  @HttpCode(200)
  async refund(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Param('paymentId', ParseUUIDPipe) paymentId: string, @Body({ schema: refundSchema }) body: z.output<typeof refundSchema>): Promise<AdminOrderView> {
    await this.access.require(user.id, 'finance.refund');
    return this.orders.refund(actor(user, req), id, paymentId, body, true);
  }

  @Post('orders/:id/payments/:paymentId/verify')
  @HttpCode(200)
  async verify(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string, @Param('paymentId', ParseUUIDPipe) paymentId: string): Promise<AdminOrderView> {
    await this.access.require(user.id, 'finance.manage');
    return this.orders.recheck(id, paymentId, await this.access.can(user.id, 'finance.refund'));
  }

  @Get('payments')
  payments(@Query({ schema: adminPaymentQuerySchema }) query: z.output<typeof adminPaymentQuerySchema>): Promise<AdminPaymentsPage> {
    return this.orders.payments(query);
  }

  // ─── Reports and exports (7.1d, P-59) ─────────────────────────────────────

  @Get('reports')
  async report(@CurrentUser() user: SessionUser, @Query({ schema: financeReportQuerySchema }) query: z.output<typeof financeReportQuerySchema>): Promise<FinanceReport> {
    return this.reports.report(query, await this.access.can(user.id, 'finance.export'));
  }

  /** A CSV file (UTF-8 with BOM, opens in Excel) of orders, payments or refunds; needs the sensitive finance.export. */
  @Get('reports/export')
  async export(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Res({ passthrough: true }) res: Response, @Query({ schema: financeExportQuerySchema }) query: z.output<typeof financeExportQuerySchema>): Promise<string> {
    await this.access.require(user.id, 'finance.export');
    const file = await this.reports.exportCsv(actor(user, req), query);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return file.body;
  }
}
