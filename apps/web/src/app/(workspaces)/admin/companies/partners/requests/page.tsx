import type { Metadata } from 'next';
import { AdminPartnerRequests } from '@/components/partners/pages';

export const metadata: Metadata = { title: 'درخواست‌های معرفی' };

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string; partner?: string }> }) {
  const sp = await searchParams;
  return <AdminPartnerRequests status={sp.status} partner={sp.partner} />;
}
