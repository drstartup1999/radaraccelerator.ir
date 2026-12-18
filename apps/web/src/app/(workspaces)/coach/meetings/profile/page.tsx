import type { Metadata } from 'next';
import { CoachProfilePage } from '@/components/mentorship/conversation-pages';

export const metadata: Metadata = { title: 'پروفایل حرفه‌ای' };

export default function Page() {
  return <CoachProfilePage />;
}
