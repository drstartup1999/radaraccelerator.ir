import type { Metadata } from 'next';
import { AdminSupportPage } from '@/components/support/admin-pages';

export const metadata: Metadata = { title: 'پشتیبانی و تیکت‌ها' };

export default function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <AdminSupportPage searchParams={searchParams} />;
}
