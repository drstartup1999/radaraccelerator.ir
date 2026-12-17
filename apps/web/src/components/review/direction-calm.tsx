import { Badge, buttonVariants, Card, cn } from '@radar/ui';
import {
  ArrowLeft, Bell, Building2, CalendarDays, ChartLine, GraduationCap, HelpCircle, LayoutDashboard, ListChecks,
  MessagesSquare, Search, Settings,
} from 'lucide-react';
import { Logo } from '../logo';
import { ChevronField } from './motifs';
import { MobileBar, NAV, phaseIndex, SAMPLE, SampleTag, TaskTone } from './parts';

/**
 * Direction A — «آرام»: closest to the TrustVest reference. Paper background, white surfaces,
 * hairline borders, small section labels, the brand blue only on actions and progress.
 */
const ICONS = [LayoutDashboard, Building2, GraduationCap, ListChecks, MessagesSquare, ChartLine];

export function CalmHome() {
  return (
    <div className="min-h-dvh bg-bg">
      <header className="border-b border-border">
        <div className="mx-auto flex h-[72px] max-w-[1200px] items-center gap-8 px-5 md:px-8">
          <Logo name="رادار" tagline="شتابدهنده آنلاین اتاق بازرگانی اصفهان" />
          <nav className="hidden flex-1 gap-6 text-[14.5px] lg:flex">
            {['درباره ما', 'برنامه‌ها', 'خدمات', 'منابع و محتوا', 'اخبار و بلاگ', 'تماس با ما'].map((n) => (
              <span key={n} className="text-text hover:text-link">{n}</span>
            ))}
          </nav>
          <div className="ms-auto flex gap-2 lg:ms-0">
            <span className={buttonVariants({ variant: 'ghost', size: 'sm' })}>ورود</span>
            <span className={buttonVariants({ variant: 'primary', size: 'sm' })}>ثبت‌نام شرکت</span>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <ChevronField className="pointer-events-none absolute -end-10 top-6 hidden w-[520px] text-border-strong md:block" />
        <div className="relative mx-auto max-w-[1200px] px-5 pb-20 pt-16 md:px-8 md:pb-28 md:pt-24">
          <Badge tone="primary">ثبت‌نام دوره‌ی نمونه باز است</Badge>
          <h1 className="mt-6 max-w-[15ch] text-[36px] font-extrabold leading-[1.3] md:text-[56px]">
            از تولید تا بازار جهانی، قدم‌به‌قدم با رادار
          </h1>
          <p className="mt-6 max-w-[52ch] text-[17px] leading-9 text-muted">
            [جای‌گذار] یک جمله‌ی معرفی از بخش محتوا: رادار به شرکت‌های تولیدی کمک می‌کند با آموزش، کوچینگ و منتورینگ صادرات را شروع کنند.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <span className={buttonVariants({ variant: 'primary' })}>شروع درخواست <ArrowLeft aria-hidden /></span>
            <span className={buttonVariants({ variant: 'secondary' })}>آشنایی با برنامه‌ها</span>
          </div>
        </div>
      </section>

      <section className="border-y border-border bg-surface">
        <div className="mx-auto max-w-[1200px] px-5 py-16 md:px-8">
          <div className="flex items-end justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-muted">مسیر رادار</div>
              <h2 className="mt-2 text-2xl font-bold md:text-[30px]">چهار مرحله تا ورود به بازار</h2>
            </div>
            <SampleTag />
          </div>
          <ol className="mt-10 grid gap-8 md:grid-cols-4 md:gap-6">
            {SAMPLE.steps.map((s, i) => (
              <li key={s.title} className="relative">
                <div className="flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-full border border-border-strong text-sm font-bold">{(i + 1).toLocaleString('fa-IR')}</span>
                  <span className="hidden h-px flex-1 bg-border md:block" />
                </div>
                <h3 className="mt-4 font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-7 text-muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-5 py-16 md:px-8">
        <h2 className="text-2xl font-bold md:text-[30px]">برنامه‌های پیش رو</h2>
        <div className="mt-8 divide-y divide-border rounded-card border border-border bg-surface">
          {SAMPLE.programs.map((p) => (
            <div key={p.title} className="flex flex-wrap items-center gap-4 px-6 py-5">
              <div className="flex-1">
                <div className="font-semibold">{p.title}</div>
                <div className="mt-0.5 text-sm text-muted">{p.meta}</div>
              </div>
              <Badge tone={p.status === 'به‌زودی' ? 'neutral' : 'success'} dot>{p.status}</Badge>
              <span className="text-sm font-medium text-link">جزئیات برنامه</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function CalmDashboard() {
  const current = phaseIndex();
  return (
    <div className="min-h-dvh bg-bg lg:flex">
      <aside className="hidden w-[264px] shrink-0 flex-col border-e border-border bg-surface px-4 py-5 lg:flex">
        <Logo name="رادار" tagline="شتابدهنده آنلاین اتاق بازرگانی اصفهان" />
        <div className="mt-6 flex h-10 items-center gap-2 rounded-control border border-border bg-surface-2 px-3 text-sm text-muted">
          <Search className="size-4" aria-hidden /> جست‌وجو
        </div>
        <div className="mt-6 px-2 text-[11px] font-semibold text-muted">منو</div>
        <nav className="mt-2 grid gap-0.5">
          {NAV.map((n, i) => {
            const Icon = ICONS[i]!;
            return (
              <span key={n} className={cn('flex h-10 items-center gap-3 rounded-[9px] px-3 text-[14px]', i === 0 ? 'bg-surface-2 font-semibold text-text-strong' : 'text-text')}>
                <Icon className={cn('size-[18px]', i === 0 ? 'text-link' : 'text-muted')} strokeWidth={1.75} aria-hidden />
                {n}
              </span>
            );
          })}
        </nav>
        <div className="mt-auto px-2 text-[11px] font-semibold text-muted">عمومی</div>
        <nav className="mt-2 grid gap-0.5 text-[14px]">
          <span className="flex h-10 items-center gap-3 px-3"><Settings className="size-[18px] text-muted" aria-hidden />تنظیمات</span>
          <span className="flex h-10 items-center gap-3 px-3"><HelpCircle className="size-[18px] text-muted" aria-hidden />راهنما و پشتیبانی</span>
        </nav>
      </aside>

      <div className="min-w-0 flex-1">
        <MobileBar />
        <header className="hidden h-16 items-center justify-between border-b border-border px-8 lg:flex">
          <div className="font-semibold">داشبورد</div>
          <div className="flex items-center gap-4 text-muted">
            <Bell className="size-5" aria-hidden />
            <span className="flex items-center gap-2 text-sm text-text"><span className="grid size-8 place-items-center rounded-full bg-primary-soft text-xs font-bold text-link">کن</span>{SAMPLE.user}</span>
          </div>
        </header>
        <main className="mx-auto max-w-[1120px] space-y-6 px-4 py-6 md:px-8 md:py-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="text-sm text-muted">{SAMPLE.company} · {SAMPLE.program}</div>
              <h1 className="mt-1 text-2xl font-bold md:text-[28px]">سلام، خوش آمدید</h1>
            </div>
            <SampleTag />
          </div>

          <Card className="p-5 md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm text-muted">{SAMPLE.phase.current}</div>
                <div className="mt-0.5 text-lg font-bold">{SAMPLE.phase.title}</div>
              </div>
              <span className={buttonVariants({ variant: 'primary', size: 'sm' })}>ادامه‌ی کارهای این فاز</span>
            </div>
            <div className="mt-5 grid grid-cols-4 gap-1.5">
              {SAMPLE.phases.map((p, i) => (
                <div key={p}>
                  <div className={cn('h-1.5 rounded-full', i < current ? 'bg-primary' : i === current ? 'bg-[linear-gradient(to_left,var(--color-primary)_46%,var(--color-surface-2)_46%)]' : 'bg-surface-2')} />
                  <div className={cn('mt-2 truncate text-xs', i === current ? 'font-semibold text-text-strong' : 'text-muted')}>{p}</div>
                </div>
              ))}
            </div>
          </Card>

          <div className="grid gap-4 sm:grid-cols-3">
            {SAMPLE.stats.map((s) => (
              <Card key={s.label} className="p-5">
                <div className="text-sm text-muted">{s.label}</div>
                <div className="mt-2 text-2xl font-bold tabular">{s.value}</div>
              </Card>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
            <Card>
              <div className="flex items-center justify-between border-b border-border px-5 py-4">
                <h2 className="font-semibold">وظایف پیش رو</h2>
                <span className="text-sm text-link">همه‌ی وظایف</span>
              </div>
              <ul className="divide-y divide-border">
                {SAMPLE.tasks.map((t) => (
                  <li key={t.title} className="flex flex-wrap items-center gap-3 px-5 py-4">
                    <ListChecks className="size-5 text-muted" aria-hidden strokeWidth={1.75} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{t.title}</div>
                      <div className="text-sm text-muted">مهلت: {t.due}</div>
                    </div>
                    <TaskTone tone={t.tone}>{t.status}</TaskTone>
                  </li>
                ))}
              </ul>
            </Card>
            <div className="space-y-6">
              <Card className="p-5">
                <h2 className="font-semibold">جلسات پیش رو</h2>
                <ul className="mt-4 space-y-4">
                  {SAMPLE.meetings.map((m) => (
                    <li key={m.title} className="flex gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-2 text-link"><CalendarDays className="size-5" aria-hidden /></span>
                      <div>
                        <div className="font-medium">{m.title}</div>
                        <div className="text-sm text-muted">{m.who} · {m.when}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
              <Card className="p-5">
                <h2 className="font-semibold">آخرین بازخورد کوچ</h2>
                <p className="mt-3 text-[15px] leading-8 text-muted">{SAMPLE.feedback}</p>
              </Card>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
