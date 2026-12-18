import type { Metadata } from 'next';
import { FinancePaymentsPage } from '@/components/finance/admin-orders';

export const metadata: Metadata = { title: 'تراکنش‌ها' };

export default function Page(props: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  return <FinancePaymentsPage searchParams={props.searchParams} />;
}
