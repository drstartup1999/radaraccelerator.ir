import type { Metadata } from 'next';
import { CompanyRequests } from '@/components/mentorship/pages';

export const metadata: Metadata = { title: 'درخواست‌های منتورینگ' };

export default function Page() {
  return <CompanyRequests />;
}
