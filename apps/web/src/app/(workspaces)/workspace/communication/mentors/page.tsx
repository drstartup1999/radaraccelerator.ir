import type { Metadata } from 'next';
import { CompanyMentors } from '@/components/mentorship/pages';

export const metadata: Metadata = { title: 'منتورها' };

export default async function Page({ searchParams }: { searchParams: Promise<{ mentor?: string }> }) {
  return <CompanyMentors mentor={(await searchParams).mentor} />;
}
