import type { Metadata } from 'next';
import { FinanceOrderPage } from '@/components/finance/admin-orders';

export const metadata: Metadata = { title: 'سفارش' };

export default function Page(props: { params: Promise<{ id: string }> }) {
  return <FinanceOrderPage params={props.params} />;
}
