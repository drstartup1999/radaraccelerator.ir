import type { Metadata } from 'next';
import { FinanceSettingsPage } from '@/components/finance/pages';

export const metadata: Metadata = { title: 'مالیات و درگاه پرداخت' };

export default function Page() {
  return <FinanceSettingsPage />;
}
