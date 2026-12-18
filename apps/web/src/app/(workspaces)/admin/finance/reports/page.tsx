import type { Metadata } from 'next';
import { FinanceReportsPage } from '@/components/finance/reports';

export const metadata: Metadata = { title: 'گزارش‌های مالی' };

export default function Page(props: { searchParams: Promise<{ from?: string; to?: string; course?: string; company?: string }> }) {
  return <FinanceReportsPage searchParams={props.searchParams} />;
}
