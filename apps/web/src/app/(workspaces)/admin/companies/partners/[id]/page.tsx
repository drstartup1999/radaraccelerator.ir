import type { Metadata } from 'next';
import { AdminPartnerEdit } from '@/components/partners/pages';

export const metadata: Metadata = { title: 'شریک' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <AdminPartnerEdit id={(await params).id} />;
}
