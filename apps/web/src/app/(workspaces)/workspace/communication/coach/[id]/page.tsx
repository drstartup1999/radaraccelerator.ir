import type { Metadata } from 'next';
import { CompanyConversation } from '@/components/mentorship/conversation-pages';

export const metadata: Metadata = { title: 'گفت‌وگو با کوچ' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <CompanyConversation id={(await params).id} />;
}
