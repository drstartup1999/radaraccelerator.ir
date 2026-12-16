import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DIRECTIONS, PAGES, reviewEnabled, type DirectionKey, type PageKey } from '@/components/review/directions';

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function DirectionPage({
  params,
  searchParams,
}: {
  params: Promise<{ direction: string; page: string }>;
  searchParams: Promise<{ theme?: string }>;
}) {
  const { direction, page } = await params;
  const { theme } = await searchParams;
  const d = DIRECTIONS[direction as DirectionKey];
  if (!reviewEnabled() || !d || !(page in PAGES)) notFound();
  const Page = d.pages[page as PageKey];
  return (
    <div data-theme={theme === 'dark' ? 'dark' : 'light'} className="bg-bg text-text">
      <Page />
    </div>
  );
}
