import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Failed } from '@/components/finance/bits';
import { OrderDocument } from '@/components/finance/company-pages';
import { requireModule } from '@/components/workspace/workspace-route';
import { getBranding, getCompanyOrder } from '@/lib/server-api';

export const metadata: Metadata = { title: 'پیش‌فاکتور' };

export default async function CompanyOrderDocRoute({ params }: { params: Promise<{ id: string }> }) {
  await requireModule('company', 'company.profile', ['active', 'limited']);
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [order, brand] = await Promise.all([getCompanyOrder(id).catch(() => undefined), getBranding()]);
  if (order === null) notFound();
  if (order === undefined) return <Failed what="پیش‌فاکتور" />;
  
  return <OrderDocument order={order} kind="proforma" seller={brand?.name ?? 'رادار'} />;
}
