import type { Metadata } from 'next';
import { FinanceDiscountsPage } from '@/components/finance/pages';

export const metadata: Metadata = { title: 'کدهای تخفیف' };

export default function Page() {
  return <FinanceDiscountsPage />;
}
