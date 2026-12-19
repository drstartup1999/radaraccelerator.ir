import type { Metadata } from 'next';
import { AdminTicketPage } from '@/components/support/admin-pages';

export const metadata: Metadata = { title: 'تیکت' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <AdminTicketPage id={(await params).id} />;
}
