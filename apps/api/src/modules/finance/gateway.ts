import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { GatewayProvider } from '@radar/contracts';
import { PrismaService } from '../../core/prisma.service.js';

export interface GatewayRequest {
  amountIrr: bigint;
  /** Where the gateway sends the browser back; the result is verified server-side afterwards. */
  callbackUrl: string;
  description: string;
}
export interface GatewayVerification {
  status: 'succeeded' | 'failed' | 'cancelled' | 'unknown';
  referenceId: string | null;
  message: string | null;
}

/** One payment provider behind the central payment service (Finance §4). A real PSP adapter implements the same. */
export interface PaymentGateway {
  readonly provider: GatewayProvider;
  request(input: GatewayRequest): Promise<{ authority: string; redirectUrl: string }>;
  /** Asks the provider (server to server) what really happened; never trusts the browser's redirect. */
  verify(input: { authority: string; amountIrr: bigint }): Promise<GatewayVerification>;
  /** Returns money of a verified payment. `refundId` is ours, so a retried call is applied once by the provider. */
  refund(input: { authority: string; amountIrr: bigint; refundId: string }): Promise<GatewayRefundResult>;
}
export interface GatewayRefundResult {
  status: 'succeeded' | 'failed';
  referenceId: string | null;
  message: string | null;
}

/**
 * The test gateway (P-56/P-57): no real money. Its "bank" is the test_gateway_payments table and its payment page is
 * /pay/test/<authority> on the web app. Verification reads the bank row, exactly as a real provider's verify call.
 */
@Injectable()
export class TestGateway implements PaymentGateway {
  readonly provider = 'test' as const;
  constructor(private readonly prisma: PrismaService) {}

  async request(input: GatewayRequest) {
    const authority = `T${randomBytes(12).toString('hex')}`;
    await this.prisma.client.testGatewayPayment.create({ data: { authority, amountIrr: input.amountIrr } });
    return { authority, redirectUrl: `/pay/test/${authority}` };
  }

  async verify({ authority, amountIrr }: { authority: string; amountIrr: bigint }): Promise<GatewayVerification> {
    const bank = await this.prisma.client.testGatewayPayment.findUnique({ where: { authority } });
    if (!bank) return { status: 'failed', referenceId: null, message: 'درگاه این پرداخت را نمی‌شناسد.' };
    if (bank.status === 'pending') return { status: 'unknown', referenceId: null, message: 'درگاه هنوز نتیجه‌ای اعلام نکرده است.' };
    if (bank.status === 'cancelled') return { status: 'cancelled', referenceId: null, message: 'پرداخت در درگاه لغو شد.' };
    if (bank.amountIrr !== amountIrr) return { status: 'failed', referenceId: null, message: 'مبلغ پرداخت‌شده با مبلغ سفارش یکی نیست.' };
    return { status: 'succeeded', referenceId: bank.referenceId, message: null };
  }

  async refund({ authority, amountIrr, refundId }: { authority: string; amountIrr: bigint; refundId: string }): Promise<GatewayRefundResult> {
    const done = await this.prisma.client.testGatewayRefund.findUnique({ where: { id: refundId } });
    if (done) return { status: 'succeeded', referenceId: done.referenceId, message: null };
    const bank = await this.prisma.client.testGatewayPayment.findUnique({ where: { authority } });
    if (!bank || bank.status !== 'paid') return { status: 'failed', referenceId: null, message: 'درگاه پرداخت موفقی با این شناسه ندارد.' };
    const before = await this.prisma.client.testGatewayRefund.aggregate({ where: { authority }, _sum: { amountIrr: true } });
    if ((before._sum.amountIrr ?? 0n) + amountIrr > bank.amountIrr) return { status: 'failed', referenceId: null, message: 'مبلغ استرداد از مبلغ پرداخت بیشتر است.' };
    const referenceId = String(500_000_000 + Math.floor(Math.random() * 400_000_000));
    await this.prisma.client.testGatewayRefund.create({ data: { id: refundId, authority, amountIrr, referenceId } });
    return { status: 'succeeded', referenceId, message: null };
  }

  /** The test bank page's buttons. Settles once; later clicks change nothing. */
  async settle(authority: string, outcome: 'paid' | 'cancelled') {
    const bank = await this.prisma.client.testGatewayPayment.findUnique({ where: { authority } });
    if (!bank) return null;
    if (bank.status === 'pending') {
      const referenceId = outcome === 'paid' ? String(100_000_000 + Math.floor(Math.random() * 900_000_000)) : null;
      await this.prisma.client.testGatewayPayment.updateMany({ where: { authority, status: 'pending' }, data: { status: outcome, referenceId, settledAt: new Date() } });
    }
    return this.prisma.client.testGatewayPayment.findUnique({ where: { authority } });
  }

  async bankPage(authority: string) {
    return this.prisma.client.testGatewayPayment.findUnique({ where: { authority } });
  }
}
