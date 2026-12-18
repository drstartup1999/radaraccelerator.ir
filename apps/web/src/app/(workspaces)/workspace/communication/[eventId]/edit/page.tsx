import type { Metadata } from 'next';
import { EditEvent } from '@/components/calendar/pages';

export const metadata: Metadata = { title: 'ویرایش رویداد' };

export default async function Page({ params }: { params: Promise<{ eventId: string }> }) {
  return <EditEvent kind="company" eventId={(await params).eventId} />;
}
