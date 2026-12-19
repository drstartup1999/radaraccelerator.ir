import type { Metadata } from 'next';
import { AdminAnnouncementsPage } from '@/components/support/announcement-pages';

export const metadata: Metadata = { title: 'اطلاعیه‌ها' };

export default function Page() {
  return <AdminAnnouncementsPage />;
}
