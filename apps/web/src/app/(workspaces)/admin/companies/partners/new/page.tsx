import type { Metadata } from 'next';
import { AdminPartnerEdit } from '@/components/partners/pages';

export const metadata: Metadata = { title: 'شریک تازه' };

export default function Page() {
  return <AdminPartnerEdit />;
}
