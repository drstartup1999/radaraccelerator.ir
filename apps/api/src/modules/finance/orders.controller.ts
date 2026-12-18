import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query, Req, Res } from '@nestjs/common';
import { orderCancelSchema, orderCreateSchema, orderPaySchema, orderQuoteSchema, testGatewaySchema, type CompanyFinanceView, type OrderQuote, type OrderView } from '@radar/contracts';
import type { Response } from 'express';
import type { z } from 'zod';
import { clientIp, CurrentUser, Public, type RadarRequest, type SessionUser } from '../../core/http.js';
import { RequireCapability } from '../access/capability.guard.js';
import { OrdersService } from './orders.service.js';

/**
 * Company › Profile & Application › Purchases and payments (7.1b, P-57; Finance §10.2). Every member of the company
 * sees the company's orders, whoever placed them; any member may order and pay, at every lifecycle level.
 */
@Controller('workspace/company/finance')
@RequireCapability('company.profile', 'limited')
export class CompanyFinanceController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  async view(@CurrentUser() user: SessionUser, @Req() req: RadarRequest): Promise<CompanyFinanceView> {
    return this.orders.view(await this.orders.buyer(user.id, clientIp(req)));
  }

  /** The buy page's first quote (no code yet). */
  @Get('quote/:courseId')
  async firstQuote(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('courseId', ParseUUIDPipe) courseId: string): Promise<OrderQuote> {
    return this.orders.quote(await this.orders.buyer(user.id, clientIp(req)), { courseId, code: '' });
  }

  @Post('quote')
  @HttpCode(200)
  async quote(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Body({ schema: orderQuoteSchema }) body: z.output<typeof orderQuoteSchema>): Promise<OrderQuote> {
    return this.orders.quote(await this.orders.buyer(user.id, clientIp(req)), body);
  }

  @Post('orders')
  async create(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Body({ schema: orderCreateSchema }) body: z.output<typeof orderCreateSchema>): Promise<OrderView> {
    return this.orders.create(await this.orders.buyer(user.id, clientIp(req)), body);
  }

  @Get('orders/:id')
  async detail(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string): Promise<OrderView> {
    return this.orders.detail(await this.orders.buyer(user.id, clientIp(req)), id);
  }

  @Post('orders/:id/cancel')
  @HttpCode(200)
  async cancel(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: orderCancelSchema }) body: z.output<typeof orderCancelSchema>): Promise<OrderView> {
    return this.orders.cancel(await this.orders.buyer(user.id, clientIp(req)), id, body.version);
  }

  @Post('orders/:id/pay')
  @HttpCode(200)
  async pay(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: orderPaySchema }) body: z.output<typeof orderPaySchema>): Promise<{ redirectUrl: string; paymentId: string }> {
    return this.orders.pay(await this.orders.buyer(user.id, clientIp(req)), id, body.idempotencyKey);
  }

  @Post('orders/:id/payments/:paymentId/verify')
  @HttpCode(200)
  async recheck(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Param('paymentId', ParseUUIDPipe) paymentId: string): Promise<OrderView> {
    return this.orders.recheck(await this.orders.buyer(user.id, clientIp(req)), id, paymentId);
  }
}

/** The gateway's return address and the test gateway's own endpoints. Public: the browser comes back from the bank. */
@Controller('payments')
export class PaymentsController {
  constructor(private readonly orders: OrdersService) {}

  @Public()
  @Get('callback/test')
  async testCallback(@Query('authority') authority: string | undefined, @Res() res: Response) {
    const r = authority ? await this.orders.finalize('test', authority) : null;
    res.redirect(302, this.orders.resultUrl(r));
  }

  @Public()
  @Get('test-gateway/:authority')
  testBank(@Param('authority') authority: string) {
    return this.orders.testBank(authority);
  }

  @Public()
  @Post('test-gateway/:authority')
  @HttpCode(200)
  testSettle(@Param('authority') authority: string, @Body({ schema: testGatewaySchema }) body: z.output<typeof testGatewaySchema>) {
    return this.orders.testSettle(authority, body.outcome);
  }
}
