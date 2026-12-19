import type { Metadata } from 'next';
import { NotificationSettingsPage } from '@/components/support/notification-pages';

export const metadata: Metadata = { title: 'اعلان‌ها' };

export default function Page() {
  return <NotificationSettingsPage />;
}
