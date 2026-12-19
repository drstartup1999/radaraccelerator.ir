import type { Metadata } from 'next';
import { SystemPage } from '@/components/system/system';

export const metadata: Metadata = { title: 'تنظیمات سیستم و اتصال‌ها' };

export default function Page() {
  return <SystemPage />;
}
