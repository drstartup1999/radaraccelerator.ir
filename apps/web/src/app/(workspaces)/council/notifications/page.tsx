import type { Metadata } from 'next';
import { NotificationsPage } from '@/components/notifications/page';

export const metadata: Metadata = { title: 'اعلان‌ها' };

export default function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <NotificationsPage ws="council" searchParams={searchParams} />;
}
