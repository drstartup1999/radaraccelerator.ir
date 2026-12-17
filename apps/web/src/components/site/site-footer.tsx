import { ChevronField } from '@radar/ui';
import Link from 'next/link';
import { PUBLIC_PAGES } from '@/lib/site';
import { Logo } from '../logo';
import { ThemeToggle } from '../theme-toggle';

/** Public site footer (approved in checkpoint 1.3): ink block with the chevron field. Contact details are placeholders until hamed sends them. */
export function SiteFooter({ brand, theme, signedIn }: { brand: { name: string; tagline: string }; theme: 'light' | 'dark' | 'system'; signedIn: boolean }) {
  const half = Math.ceil((PUBLIC_PAGES.length - 1) / 2);
  return (
    <footer className="mt-24 border-t border-border bg-ink-block text-on-ink/75">
      <div className="relative mx-auto grid max-w-[1200px] grid-cols-1 gap-10 overflow-hidden px-5 py-14 md:grid-cols-[1.4fr_1fr_1fr] md:px-8">
        <ChevronField className="pointer-events-none absolute -end-20 bottom-0 w-[420px] text-primary opacity-25" />
        <div className="relative">
          <Logo name={brand.name} tagline={brand.tagline} onInk />
          <p className="mt-4 max-w-[40ch] text-sm leading-7">[جای‌گذار] معرفی کوتاه رادار از بخش محتوا.</p>
        </div>
        <nav aria-label="پیوندهای پانویس" className="relative grid grid-cols-2 gap-6 text-sm md:col-span-1">
          {[PUBLIC_PAGES.slice(1, half + 1), PUBLIC_PAGES.slice(half + 1)].map((group, i) => (
            <div key={i}>
              <div className="font-semibold text-on-ink">{i === 0 ? brand.name : 'راهنما'}</div>
              <ul className="mt-3 space-y-1">
                {group.map((p) => (
                  <li key={p.slug}>
                    <Link href={`/${p.slug}`} className="inline-flex min-h-8 items-center transition-colors hover:text-on-ink">{p.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="relative text-sm">
          <div className="font-semibold text-on-ink">تماس</div>
          <p className="mt-3 leading-7">[جای‌گذار] نشانی، تلفن و ایمیل از بخش محتوا.</p>
        </div>
      </div>
      <div className="border-t border-on-ink/10">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-5 py-5 text-sm md:px-8">
          <span>[جای‌گذار] متن حق نشر از تنظیمات سایت.</span>
          <ThemeToggle initial={theme} signedIn={signedIn} onInk />
        </div>
      </div>
    </footer>
  );
}
