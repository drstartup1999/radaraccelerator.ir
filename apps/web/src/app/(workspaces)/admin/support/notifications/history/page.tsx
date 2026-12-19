import type { Metadata } from 'next';
import { NotificationHistoryPage } from '@/components/support/notification-pages';

export const metadata: Metadata = { title: 'سابقه‌ی اعلان‌ها' };

export default function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <NotificationHistoryPage searchParams={searchParams} />;
}
