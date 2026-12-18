import type { Metadata } from 'next';
import { NewEvent } from '@/components/calendar/pages';

export const metadata: Metadata = { title: 'رویداد تازه' };

export default async function Page({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  return <NewEvent kind="council" date={(await searchParams).date} />;
}
