import type { Metadata } from 'next';
import { CompanyNewTicketPage } from '@/components/support/company-pages';

export const metadata: Metadata = { title: 'تیکت جدید' };

export default function Page() {
  return <CompanyNewTicketPage />;
}
