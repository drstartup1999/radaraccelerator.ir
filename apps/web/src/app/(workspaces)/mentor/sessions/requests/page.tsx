import type { Metadata } from 'next';
import { MentorRequests } from '@/components/mentorship/pages';

export const metadata: Metadata = { title: 'درخواست‌های منتورینگ' };

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  return <MentorRequests status={(await searchParams).status} />;
}
