import { buttonVariants } from '@radar/ui';
import Link from 'next/link';
import { PUBLIC_PAGES } from '@/lib/site';
import { Logo } from '../logo';
import { MobileSiteNav } from './mobile-site-nav';

export function SiteHeader({ brand, signedInHref }: { brand: { name: string; tagline: string }; signedInHref: string | null }) {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-[color-mix(in_oklab,var(--color-bg)_88%,transparent)] backdrop-blur">
      <div className="mx-auto flex h-[72px] max-w-[1200px] items-center gap-6 px-4 md:px-8">
        <Link href="/" aria-label={`${brand.name}، صفحه‌ی اصلی`}>
          <Logo name={brand.name} tagline={brand.tagline} />
        </Link>
        <nav aria-label="منوی سایت" className="hidden flex-1 lg:block">
          <ul className="flex items-center gap-1">
            {PUBLIC_PAGES.slice(1).map((p) => (
              <li key={p.slug}>
                <Link href={`/${p.slug}`} className="rounded-control px-3 py-2 text-[14.5px] text-text hover:bg-surface-2">
                  {p.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ms-auto flex items-center gap-2 lg:ms-0">
          {signedInHref ? (
            <Link href={signedInHref} className={buttonVariants({ variant: 'primary', size: 'sm' })}>ورود به فضای کاری</Link>
          ) : (
            <>
              <Link href="/login" className={buttonVariants({ variant: 'secondary', size: 'sm', className: 'hidden sm:inline-flex' })}>ورود</Link>
              <Link href="/register" className={buttonVariants({ variant: 'primary', size: 'sm' })}>ثبت‌نام</Link>
            </>
          )}
          <MobileSiteNav />
        </div>
      </div>
    </header>
  );
}
