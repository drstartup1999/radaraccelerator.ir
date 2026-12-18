import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Failed } from '@/components/finance/bits';
import { OrderPage } from '@/components/finance/company-pages';
import { requireModule } from '@/components/workspace/workspace-route';
import { getCompanyOrder } from '@/lib/server-api';

export const metadata: Metadata = { title: 'سفارش' };

export default async function CompanyOrderRoute({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ payment?: string }> }) {
  await requireModule('company', 'company.profile', ['active', 'limited']);
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const order = await getCompanyOrder(id).catch(() => undefined);
  if (order === null) notFound();
  if (order === undefined) return <Failed what="سفارش" />;
  return <OrderPage order={order} paymentId={typeof sp.payment === 'string' ? sp.payment : null} />;
}
