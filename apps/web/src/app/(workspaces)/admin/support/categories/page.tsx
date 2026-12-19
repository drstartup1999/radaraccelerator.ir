import type { Metadata } from 'next';
import { TicketCategoriesPage } from '@/components/support/desk-pages';

export const metadata: Metadata = { title: 'دسته‌های تیکت' };

export default function Page() {
  return <TicketCategoriesPage />;
}
