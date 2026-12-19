import type { Metadata } from 'next';
import { CannedResponsesPage } from '@/components/support/desk-pages';

export const metadata: Metadata = { title: 'پاسخ‌های آماده' };

export default function Page() {
  return <CannedResponsesPage />;
}
