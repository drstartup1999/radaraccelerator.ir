import type { Metadata } from 'next';
import { CalendarHome, type CalendarSearch } from '@/components/calendar/pages';

export const metadata: Metadata = { title: 'ارتباطات و منتورینگ' };

export default async function Page({ searchParams }: { searchParams: Promise<CalendarSearch> }) {
  return <CalendarHome kind="company" search={await searchParams} />;
}
