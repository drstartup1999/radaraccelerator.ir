import type { Metadata } from 'next';
import { DataCenterPage } from '@/components/system/data';

export const metadata: Metadata = { title: 'ورود و خروج داده' };

export default function Page() {
  return <DataCenterPage />;
}
