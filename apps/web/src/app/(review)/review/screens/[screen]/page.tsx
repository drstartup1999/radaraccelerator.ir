import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { reviewEnabled } from '@/components/review/directions';
import type { ScreenKey } from '@/components/review/screens/nav';
import { makeGo, SCREENS } from '@/components/review/screens/registry';

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function ScreenPage({ params, searchParams }: { params: Promise<{ screen: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { screen } = await params;
  const q = await searchParams;
  const s = SCREENS[screen as ScreenKey];
  if (!reviewEnabled() || !s) notFound();
  return (
    <div data-theme={q.theme === 'dark' ? 'dark' : 'light'} className="bg-bg text-text">
      {s.render(makeGo(q.theme), q)}
    </div>
  );
}
