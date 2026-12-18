import { Card, StatePanel } from '@radar/ui';
import { CreditCard, ShieldAlert } from 'lucide-react';
import type { Metadata } from 'next';
import { TestBank } from '@/components/finance/company-forms';
import { formatToman } from '@/lib/format';
import { getTestBank } from '@/lib/server-api';

export const metadata: Metadata = { title: 'درگاه پرداخت آزمایشی', robots: { index: false } };

/** The test gateway's "bank" page (P-56/P-57): exists only where the test gateway is allowed (never production). */
export default async function TestGatewayPage({ params }: { params: Promise<{ authority: string }> }) {
  const { authority } = await params;
  const bank = /^T[0-9a-f]{24}$/.test(authority) ? await getTestBank(authority).catch(() => null) : null;
  return (
    <div className="grid min-h-dvh place-items-center bg-bg px-4 py-10">
      <div className="w-full max-w-[440px] space-y-4">
        <div className="rounded-[12px] border border-dashed border-warning bg-warning-soft px-4 py-3 text-center text-sm text-text">
          <ShieldAlert className="me-1 inline size-4 text-warning" aria-hidden /> درگاه آزمایشی است؛ پول واقعی جابه‌جا نمی‌شود و اطلاعات کارت گرفته نمی‌شود.
        </div>
        {bank ? (
          <Card className="space-y-6 p-6">
            <div className="text-center">
              <span className="mx-auto grid size-12 place-items-center rounded-full bg-primary-soft text-link"><CreditCard className="size-6" aria-hidden /></span>
              <h1 className="mt-3 text-xl font-bold">پرداخت آزمایشی</h1>
              {bank.description ? <p className="mt-1 text-sm text-muted">{bank.description}</p> : null}
            </div>
            <div className="flex items-baseline justify-between border-y border-border py-4">
              <span className="text-muted">مبلغ</span>
              <span className="tabular text-2xl font-bold text-text-strong">{formatToman(bank.amountIrr)}</span>
            </div>
            <TestBank bank={bank} />
          </Card>
        ) : (
          <Card><StatePanel className="py-12" icon={<CreditCard aria-hidden />} title="این پرداخت پیدا نشد" description="پیوند پرداخت نادرست است یا درگاه آزمایشی روی این سرور فعال نیست." /></Card>
        )}
      </div>
    </div>
  );
}
