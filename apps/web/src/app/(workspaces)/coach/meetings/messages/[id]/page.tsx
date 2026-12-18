import type { Metadata } from 'next';
import { CoachConversation } from '@/components/mentorship/conversation-pages';

export const metadata: Metadata = { title: 'گفت‌وگو' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <CoachConversation id={(await params).id} />;
}
