import type { Metadata } from 'next';
import { EventPage } from '@/components/calendar/pages';

export const metadata: Metadata = { title: 'رویداد' };

export default async function Page({ params }: { params: Promise<{ eventId: string }> }) {
  return <EventPage kind="council" eventId={(await params).eventId} />;
}
