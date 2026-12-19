import type { Metadata } from 'next';
import { BuilderPage } from '@/components/system/builder';

export const metadata: Metadata = { title: 'گزارش‌ساز' };

export default function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <BuilderPage searchParams={searchParams} />;
}
