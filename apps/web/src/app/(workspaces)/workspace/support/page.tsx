import type { Metadata } from 'next';
import { CompanySupportPage } from '@/components/support/company-pages';

export const metadata: Metadata = { title: 'پشتیبانی' };

export default function Page() {
  return <CompanySupportPage />;
}
