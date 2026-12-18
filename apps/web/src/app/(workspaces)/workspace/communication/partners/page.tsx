import type { Metadata } from 'next';
import { CompanyPartners, type PartnerSearch } from '@/components/partners/pages';

export const metadata: Metadata = { title: 'شرکا و خدمات' };

export default async function Page({ searchParams }: { searchParams: Promise<PartnerSearch> }) {
  return <CompanyPartners search={await searchParams} />;
}
