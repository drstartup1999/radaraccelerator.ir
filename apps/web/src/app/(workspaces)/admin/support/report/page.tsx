import type { Metadata } from 'next';
import { SupportReportPage } from '@/components/support/desk-pages';

export const metadata: Metadata = { title: 'گزارش عملکرد پشتیبانی' };

export default function Page({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  return <SupportReportPage searchParams={searchParams} />;
}
