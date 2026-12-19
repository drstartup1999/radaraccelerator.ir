import type { Metadata } from 'next';
import { SupportHoursPage } from '@/components/support/desk-pages';

export const metadata: Metadata = { title: 'ساعات کاری پشتیبانی' };

export default function Page() {
  return <SupportHoursPage />;
}
