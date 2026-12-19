import type { Metadata } from 'next';
import { CompanyTicketPage } from '@/components/support/company-pages';

export const metadata: Metadata = { title: 'تیکت پشتیبانی' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <CompanyTicketPage id={(await params).id} />;
}
