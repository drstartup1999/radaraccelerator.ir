import type { Metadata } from 'next';
import { AdminPartnerRequest } from '@/components/partners/pages';

export const metadata: Metadata = { title: 'درخواست معرفی' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <AdminPartnerRequest id={(await params).id} />;
}
