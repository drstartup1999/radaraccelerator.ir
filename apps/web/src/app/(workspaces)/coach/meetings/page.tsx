import type { Metadata } from 'next';
import { CalendarHome, type CalendarSearch } from '@/components/calendar/pages';

export const metadata: Metadata = { title: 'تقویم' };

export default async function Page({ searchParams }: { searchParams: Promise<CalendarSearch> }) {
  return <CalendarHome kind="coach" search={await searchParams} />;
}
