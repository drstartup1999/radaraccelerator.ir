import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { WORKSPACE_BASE_PATH } from '@radar/contracts';
import { LoginForm } from './login-form';
import { getMe } from '@/lib/server-api';

export const metadata: Metadata = { title: 'ورود' };

function safeNext(next: string | undefined): string | null {
  // Only same-site relative paths; never protocol-relative or absolute URLs.
  return next && next.startsWith('/') && !next.startsWith('//') ? next : null;
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const me = await getMe().catch(() => null);
  if (me?.workspaces[0]) redirect(safeNext(next) ?? WORKSPACE_BASE_PATH[me.workspaces[0]]);
  return <LoginForm next={safeNext(next)} devHint={process.env.NODE_ENV !== 'production' || process.env.APP_ENV === 'staging'} />;
}
