import type { Metadata } from 'next';
import { CoachMentors } from '@/components/mentorship/pages';

export const metadata: Metadata = { title: 'منتورها' };

export default function Page() {
  return <CoachMentors />;
}
