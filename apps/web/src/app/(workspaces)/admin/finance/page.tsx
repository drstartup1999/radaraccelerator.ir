import type { Metadata } from 'next';
import { FinanceOverviewPage } from '@/components/finance/pages';

export const metadata: Metadata = { title: 'مالی و پرداخت‌ها' };

export default function Page() {
  return <FinanceOverviewPage />;
}
