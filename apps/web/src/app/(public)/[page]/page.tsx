import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PublicPlaceholder } from '@/components/site/page-placeholder';
import { PUBLIC_PAGES } from '@/lib/site';

/** Pages with their own route folder are left out here. */
const OWN_ROUTE = new Set(['programs']);

export function generateStaticParams() {
  return PUBLIC_PAGES.filter((p) => p.slug && !OWN_ROUTE.has(p.slug)).map((p) => ({ page: p.slug }));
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
  return <PublicPlaceholder title={p.label} checkpoint="۲.۳" />;
}
