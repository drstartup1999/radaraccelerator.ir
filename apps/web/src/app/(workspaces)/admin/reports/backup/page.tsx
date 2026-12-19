import type { Metadata } from 'next';
import { BackupPage } from '@/components/system/backup';

export const metadata: Metadata = { title: 'پشتیبان‌گیری و بازیابی' };

export default function Page() {
  return <BackupPage />;
}
