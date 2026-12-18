import type { Metadata } from 'next';
import { MentorProfilePage } from '@/components/mentorship/pages';

export const metadata: Metadata = { title: 'پروفایل حرفه‌ای' };

export default function Page() {
  return <MentorProfilePage />;
}
