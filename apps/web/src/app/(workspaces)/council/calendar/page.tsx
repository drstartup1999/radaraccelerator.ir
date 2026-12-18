import type { Metadata } from 'next';
import { CalendarHome, type CalendarSearch } from '@/components/calendar/pages';

export const metadata: Metadata = { title: 'تقویم جلسات' };

export default async function Page({ searchParams }: { searchParams: Promise<CalendarSearch> }) {
  return <CalendarHome kind="council" search={await searchParams} />;
}
