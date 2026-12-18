import type { Metadata } from 'next';
import { CompanyPartner } from '@/components/partners/pages';

export const metadata: Metadata = { title: 'شریک' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <CompanyPartner id={(await params).id} />;
}
