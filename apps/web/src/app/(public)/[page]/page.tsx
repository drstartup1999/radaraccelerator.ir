import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PublicPlaceholder } from '@/components/site/page-placeholder';
import { PUBLIC_PAGES } from '@/lib/site';

const CHECKPOINT: Record<string, string> = { programs: '۲.۲' };

export function generateStaticParams() {
  return PUBLIC_PAGES.filter((p) => p.slug).map((p) => ({ page: p.slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ page: string }> }): Promise<Metadata> {
  const { page } = await params;
  return { title: PUBLIC_PAGES.find((p) => p.slug === page)?.label };
}

export default async function PublicPage({ params }: { params: Promise<{ page: string }> }) {
  const { page } = await params;
  const p = PUBLIC_PAGES.find((x) => x.slug === page);
  if (!p) notFound();
  return <PublicPlaceholder title={p.label} checkpoint={CHECKPOINT[page] ?? '۲.۳'} />;
}
