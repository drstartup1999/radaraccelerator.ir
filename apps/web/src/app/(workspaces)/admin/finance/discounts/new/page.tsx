import type { Metadata } from 'next';
import { FinanceDiscountEditPage } from '@/components/finance/pages';

export const metadata: Metadata = { title: 'کد تخفیف تازه' };

export default function Page() {
  return <FinanceDiscountEditPage />;
}
