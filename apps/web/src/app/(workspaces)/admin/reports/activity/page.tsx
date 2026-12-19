import type { Metadata } from 'next';
import { ActivityPage } from '@/components/system/activity';

export const metadata: Metadata = { title: 'تاریخچه‌ی فعالیت' };

export default function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <ActivityPage searchParams={searchParams} />;
}
