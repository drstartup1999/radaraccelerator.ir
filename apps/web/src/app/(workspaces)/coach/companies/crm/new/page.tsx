import type { Metadata } from 'next';
import { CrmNewPage } from '@/components/crm/pages';

export const metadata: Metadata = { title: 'رابطه‌ی تازه' };

export default function Page() {
  return <CrmNewPage ws="coach" />;
}
