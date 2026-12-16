import Link from 'next/link';
import type { ReactNode } from 'react';
import { Logo } from '@/components/logo';
import { getBranding } from '@/lib/server-api';

/** Auth pages: vertical logo, centred card (brand book: vertical variant for login/register). */
export default async function AuthLayout({ children }: { children: ReactNode }) {
  const brand = await getBranding();
  return (
    <main id="main" className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-[420px]">
        <Link href="/" className="mb-8 flex justify-center" aria-label="بازگشت به صفحه‌ی اصلی">
          <Logo name={brand?.name ?? 'رادار'} tagline={brand?.tagline ?? ''} />
        </Link>
        {children}
      </div>
    </main>
  );
}
