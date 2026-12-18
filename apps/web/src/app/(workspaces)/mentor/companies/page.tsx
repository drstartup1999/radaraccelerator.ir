import type { Metadata } from 'next';
import { MentorCompanies } from '@/components/mentorship/pages';

export const metadata: Metadata = { title: 'شرکت‌ها و تخصیص‌ها' };

export default function Page() {
  return <MentorCompanies />;
}
