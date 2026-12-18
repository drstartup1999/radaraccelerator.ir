import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Failed } from '@/components/finance/bits';
import { BuyBlocked, BuyPage } from '@/components/finance/company-pages';
import { requireModule } from '@/components/workspace/workspace-route';
import { getOrderQuote } from '@/lib/server-api';

export const metadata: Metadata = { title: 'خرید دوره' };

export default async function CompanyBuyRoute({ params }: { params: Promise<{ courseId: string }> }) {
  await requireModule('company', 'company.profile', ['active', 'limited']);
  const { courseId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(courseId)) notFound();
  const quote = await getOrderQuote(courseId).catch(() => undefined);
  if (quote === null) notFound();
  if (quote === undefined) return <Failed what="قیمت دوره" />;
  return 'blocked' in quote ? <BuyBlocked message={quote.blocked} /> : <BuyPage quote={quote} />;
}
