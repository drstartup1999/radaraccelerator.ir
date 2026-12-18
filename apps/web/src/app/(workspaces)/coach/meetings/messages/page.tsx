import type { Metadata } from 'next';
import { CoachConversations } from '@/components/mentorship/conversation-pages';

export const metadata: Metadata = { title: 'گفت‌وگو با شرکت‌ها' };

export default async function Page({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  return <CoachConversations filter={(await searchParams).filter} />;
}
