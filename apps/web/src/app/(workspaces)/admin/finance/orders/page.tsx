import type { Metadata } from 'next';
import { FinanceOrdersPage } from '@/components/finance/admin-orders';

export const metadata: Metadata = { title: 'سفارش‌ها' };

export default function Page(props: { searchParams: Promise<{ q?: string; status?: string; company?: string; page?: string }> }) {
  return <FinanceOrdersPage searchParams={props.searchParams} />;
}
