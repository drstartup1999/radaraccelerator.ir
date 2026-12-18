import type { Metadata } from 'next';
import { FinancePricingPage } from '@/components/finance/pages';

export const metadata: Metadata = { title: 'قیمت دوره‌ها' };

export default function Page() {
  return <FinancePricingPage />;
}
