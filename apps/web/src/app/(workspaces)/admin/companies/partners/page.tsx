import type { Metadata } from 'next';
import { AdminPartners } from '@/components/partners/pages';

export const metadata: Metadata = { title: 'شرکا و ارائه‌دهندگان خدمات' };

export default function Page() {
  return <AdminPartners />;
}
