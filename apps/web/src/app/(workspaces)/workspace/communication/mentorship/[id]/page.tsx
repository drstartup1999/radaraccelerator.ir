import type { Metadata } from 'next';
import { CompanyRequest } from '@/components/mentorship/pages';

export const metadata: Metadata = { title: 'درخواست منتورینگ' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <CompanyRequest id={(await params).id} />;
}
