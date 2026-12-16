import Link from 'next/link';
import { PUBLIC_PAGES } from '@/lib/site';
import { Logo } from '../logo';
import { ThemeToggle } from '../theme-toggle';

export function SiteFooter({ brand, theme }: { brand: { name: string; tagline: string }; theme: 'light' | 'dark' | 'system' }) {
  return (
    <footer className="mt-24 border-t border-border bg-surface">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-4 py-12 md:grid-cols-[1.2fr_2fr] md:px-8">
        <div className="space-y-4">
          <Logo name={brand.name} tagline={brand.tagline} />
          <p className="max-w-sm text-sm leading-7 text-muted">[جای‌گذار] معرفی کوتاه رادار از بخش مدیریت محتوا خوانده می‌شود.</p>
        </div>
        <nav aria-label="پیوندهای پانویس" className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">
          {PUBLIC_PAGES.map((p) => (
            <Link key={p.slug} href={`/${p.slug}`} className="py-1 text-sm text-text hover:text-link">
              {p.label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-4 py-5 text-sm text-muted md:px-8">
          <span>[جای‌گذار] متن حق نشر و نشانی از تنظیمات سایت خوانده می‌شود.</span>
          <ThemeToggle initial={theme} signedIn={false} />
        </div>
      </div>
    </footer>
  );
}
