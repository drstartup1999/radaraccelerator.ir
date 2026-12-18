import type { Metadata } from 'next';
import { CoachNewRecommendation } from '@/components/mentorship/pages';

export const metadata: Metadata = { title: 'پیشنهاد منتور' };

export default async function Page({ searchParams }: { searchParams: Promise<{ mentor?: string }> }) {
  return <CoachNewRecommendation mentor={(await searchParams).mentor} />;
}
