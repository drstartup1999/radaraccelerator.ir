import type { Metadata } from 'next';
import { CalendarHome, type CalendarSearch } from '@/components/calendar/pages';

export const metadata: Metadata = { title: 'منتورینگ و جلسات' };

export default async function Page({ searchParams }: { searchParams: Promise<CalendarSearch> }) {
  return <CalendarHome kind="mentor" search={await searchParams} />;
}
