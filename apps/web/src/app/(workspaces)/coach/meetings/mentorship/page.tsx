import type { Metadata } from 'next';
import { CoachRequests } from '@/components/mentorship/pages';

export const metadata: Metadata = { title: 'هماهنگی منتورینگ' };

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  return <CoachRequests status={(await searchParams).status} />;
}
