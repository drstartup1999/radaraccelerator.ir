import type { Metadata } from 'next';
import { MeetingRecordsPage } from '@/components/calendar/records-pages';

export const metadata: Metadata = { title: 'صورت‌جلسه‌ها و اقدام‌ها' };

export default function Page() {
  return <MeetingRecordsPage kind="company" />;
}
