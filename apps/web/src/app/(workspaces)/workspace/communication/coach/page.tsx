import type { Metadata } from 'next';
import { CompanyCoach } from '@/components/mentorship/conversation-pages';

export const metadata: Metadata = { title: 'کوچ و گفت‌وگو' };

export default function Page() {
  return <CompanyCoach />;
}
