import type { Metadata } from 'next';
import { CompanyPartnerRequest } from '@/components/partners/pages';

export const metadata: Metadata = { title: 'درخواست معرفی' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <CompanyPartnerRequest id={(await params).id} />;
}
