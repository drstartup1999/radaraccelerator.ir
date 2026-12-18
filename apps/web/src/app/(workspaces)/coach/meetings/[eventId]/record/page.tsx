import type { Metadata } from 'next';
import { MeetingRecordEditPage } from '@/components/calendar/records-pages';

export const metadata: Metadata = { title: 'صورت‌جلسه' };

export default async function Page({ params }: { params: Promise<{ eventId: string }> }) {
  return <MeetingRecordEditPage kind="coach" eventId={(await params).eventId} />;
}
