import type { Metadata } from 'next';
import { CrmListPage, type CrmSearch } from '@/components/crm/pages';

export const metadata: Metadata = { title: 'CRM داخلی' };

export default async function Page({ searchParams }: { searchParams: Promise<CrmSearch> }) {
  return <CrmListPage ws="admin" search={await searchParams} />;
}
