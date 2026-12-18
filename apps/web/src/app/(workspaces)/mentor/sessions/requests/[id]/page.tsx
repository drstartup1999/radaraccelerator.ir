import type { Metadata } from 'next';
import { MentorRequest } from '@/components/mentorship/pages';

export const metadata: Metadata = { title: 'درخواست منتورینگ' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <MentorRequest id={(await params).id} />;
}
