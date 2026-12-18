import type { Metadata } from 'next';
import { FinanceDiscountEditPage } from '@/components/finance/pages';

export const metadata: Metadata = { title: 'کد تخفیف' };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const [{ id }, { created }] = await Promise.all([params, searchParams]);
  return <FinanceDiscountEditPage id={id} created={created === '1'} />;
}
