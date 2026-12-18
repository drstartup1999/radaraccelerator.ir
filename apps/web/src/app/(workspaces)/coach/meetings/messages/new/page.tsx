import type { Metadata } from 'next';
import { CoachNewConversation } from '@/components/mentorship/conversation-pages';

export const metadata: Metadata = { title: 'گفت‌وگوی تازه' };

export default async function Page({ searchParams }: { searchParams: Promise<{ company?: string }> }) {
  return <CoachNewConversation company={(await searchParams).company} />;
}
