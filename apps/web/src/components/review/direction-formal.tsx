import { buttonVariants, Card, cn } from "@radar/ui";
import {
  ArrowLeft, Bell, Building2, CalendarDays, ChartLine, GraduationCap, LayoutDashboard, ListChecks, MessagesSquare,
} from 'lucide-react';
import { Logo } from '../logo';
import { ChevronField } from './motifs';
import { MobileBar, NAV, phaseIndex, SAMPLE, SampleTag, TaskTone } from './parts';

/**
 * Direction C — «رسمی»: institutional and calm, closest to a chamber-of-commerce identity.
 * Ink-black navigation and hero in both themes, paper content, generous whitespace,
 * editorial numbering, brand blue as thin highlight lines and focused actions.
 */
const ICONS = [LayoutDashboard, Building2, GraduationCap, ListChecks, MessagesSquare, ChartLine];
const INK = '#0B1215';

export function FormalHome() {
  return (
    <div className="min-h-dvh bg-bg">
      <section className="relative overflow-hidden text-white" style={{ background: INK }}>
        <ChevronField className="pointer-events-none absolute -start-24 bottom-0 w-[700px] text-primary opacity-35" />
        <header className="relative mx-auto flex h-[80px] max-w-[1200px] items-center gap-8 border-b border-white/10 px-5 md:px-8">
          <span className="[&_.text-text-strong]:text-white [&_.text-muted]:text-white/60 [&_span.border-dashed]:border-white/30">
            <Logo name="رادار" tagline="شتابدهنده آنلاین اتاق بازرگانی اصفهان" />
          </span>
          <nav className="hidden flex-1 gap-7 text-[14.5px] text-white/80 lg:flex">
            {['درباره ما', 'برنامه‌ها', 'خدمات', 'منابع و محتوا', 'اخبار و بلاگ', 'تماس با ما'].map((n) => (
              <span key={n}>{n}</span>
            ))}
          </nav>
          <span className="ms-auto inline-flex h-10 items-center rounded-control border border-white/25 px-4 text-sm lg:ms-0">ورود</span>
        </header>
        <div className="relative mx-auto max-w-[1200px] px-5 pb-24 pt-16 md:px-8 md:pb-32 md:pt-24">
          <div className="h-[3px] w-16 bg-primary" />
          <h1 className="mt-8 max-w-[16ch] text-white text-[36px] font-bold leading-[1.35] md:text-[58px]">شتابدهنده آنلاین اتاق بازرگانی اصفهان</h1>
          <p className="mt-6 max-w-[50ch] text-[17px] leading-9 text-white/70">
            [جای‌گذار] یک جمله‌ی معرفی رسمی از بخش محتوا درباره‌ی مأموریت رادار در توسعه‌ی صادرات استان.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <span className={buttonVariants({ variant: 'primary' })}>ثبت‌نام شرکت <ArrowLeft aria-hidden /></span>
            <span className="inline-flex h-[var(--control-h)] items-center rounded-control px-5 text-white/85 underline-offset-4 hover:underline">درباره‌ی برنامه‌ها</span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-5 py-20 md:px-8 md:py-24">
        <div className="grid gap-12 md:grid-cols-[1fr_2fr]">
          <div>
            <div className="text-sm font-semibold text-link">مسیر رادار</div>
            <h2 className="mt-3 text-2xl font-bold md:text-[32px]">از ثبت‌نام تا بازار هدف</h2>
            <SampleTag className="mt-4" />
          </div>
          <ol className="divide-y divide-border border-y border-border">
            {SAMPLE.steps.map((s, i) => (
              <li key={s.title} className="grid grid-cols-[64px_1fr] gap-4 py-6">
                <span className="text-[28px] font-light text-muted tabular">{(i + 1).toLocaleString('fa-IR')}</span>
                <div>
                  <h3 className="text-lg font-semibold">{s.title}</h3>
                  <p className="mt-1 text-[15px] leading-8 text-muted">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="border-t border-border bg-surface">
        <div className="mx-auto grid max-w-[1200px] gap-6 px-5 py-16 md:grid-cols-2 md:px-8">
          {SAMPLE.programs.map((p) => (
            <div key={p.title} className="border-s-2 border-primary ps-6">
              <div className="text-sm text-muted">{p.status} · {p.meta}</div>
              <div className="mt-2 text-xl font-semibold">{p.title}</div>
              <div className="mt-4 text-sm font-medium text-link">مشاهده‌ی جزئیات</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function FormalDashboard() {
  const current = phaseIndex();
  return (
    <div className="min-h-dvh bg-bg lg:flex">
      <aside className="hidden w-[256px] shrink-0 flex-col px-4 py-6 text-white lg:flex" style={{ background: INK }}>
        <span className="[&_.text-text-strong]:text-white [&_.text-muted]:text-white/55 [&_span.border-dashed]:border-white/30">
          <Logo name="رادار" tagline="شتابدهنده آنلاین اتاق بازرگانی اصفهان" />
        </span>
        <div className="mt-8 rounded-[10px] border border-white/10 px-3 py-3 text-sm">
          <div className="text-white/50">برنامه</div>
          <div className="mt-0.5 font-medium">{SAMPLE.program}</div>
        </div>
        <nav className="mt-6 grid gap-0.5">
          {NAV.map((n, i) => {
            const Icon = ICONS[i]!;
            return (
              <span key={n} className={cn('relative flex h-11 items-center gap-3 rounded-[8px] px-3 text-[14px]', i === 0 ? 'bg-white/10 font-semibold' : 'text-white/70')}>
                {i === 0 ? <span className="absolute inset-y-2.5 start-0 w-[3px] rounded-full bg-primary" /> : null}
                <Icon className={cn('size-[18px]', i === 0 ? 'text-primary' : 'text-white/50')} strokeWidth={1.75} aria-hidden />
                {n}
              </span>
            );
          })}
        </nav>
      </aside>

      <div className="min-w-0 flex-1">
        <MobileBar />
        <header className="hidden h-[72px] items-center justify-between border-b border-border bg-surface px-10 lg:flex">
          <div>
            <div className="text-xs text-muted">{SAMPLE.company}</div>
            <div className="font-semibold">داشبورد</div>
          </div>
          <div className="flex items-center gap-5 text-muted">
            <SampleTag />
            <Bell className="size-5" aria-hidden />
            <span className="grid size-9 place-items-center rounded-full border border-border text-xs font-bold text-text">کن</span>
          </div>
        </header>
        <main className="mx-auto max-w-[1100px] space-y-8 px-4 py-8 md:px-10 md:py-10">
          <section>
            <div className="h-[3px] w-12 bg-primary" />
            <h1 className="mt-5 text-[26px] font-bold md:text-[30px]">{SAMPLE.phase.title}</h1>
            <p className="mt-1 text-muted">{SAMPLE.phase.current} · {SAMPLE.program}</p>
            <ol className="mt-7 grid grid-cols-4 border-t border-border">
              {SAMPLE.phases.map((p, i) => (
                <li key={p} className={cn('-mt-px border-t-2 pt-3 text-xs md:text-sm', i < current ? 'border-primary text-text' : i === current ? 'border-text-strong font-semibold text-text-strong' : 'border-transparent text-muted')}>
                  <span className="tabular">{(i + 1).toLocaleString('fa-IR')}</span>
                  <span className="mt-1 block truncate">{p}</span>
                </li>
              ))}
            </ol>
          </section>

          <div className="grid divide-y divide-border rounded-card border border-border bg-surface sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {SAMPLE.stats.map((s) => (
              <div key={s.label} className="p-6">
                <div className="text-sm text-muted">{s.label}</div>
                <div className="mt-2 text-[26px] font-semibold tabular">{s.value}</div>
              </div>
            ))}
          </div>

          <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
            <section>
              <div className="flex items-baseline justify-between">
                <h2 className="text-lg font-semibold">وظایف پیش رو</h2>
                <span className="text-sm text-link">همه</span>
              </div>
              <ul className="mt-4 divide-y divide-border border-y border-border">
                {SAMPLE.tasks.map((t) => (
                  <li key={t.title} className="flex flex-wrap items-center gap-3 py-4">
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{t.title}</div>
                      <div className="text-sm text-muted">مهلت: {t.due}</div>
                    </div>
                    <TaskTone tone={t.tone}>{t.status}</TaskTone>
                  </li>
                ))}
              </ul>
            </section>
            <section className="space-y-6">
              <Card className="p-6">
                <h2 className="font-semibold">جلسات پیش رو</h2>
                <ul className="mt-4 space-y-4">
                  {SAMPLE.meetings.map((m) => (
                    <li key={m.title} className="flex gap-3">
                      <CalendarDays className="mt-1 size-5 shrink-0 text-link" aria-hidden strokeWidth={1.75} />
                      <div>
                        <div className="font-medium">{m.title}</div>
                        <div className="text-sm text-muted">{m.who} · {m.when}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
              <figure className="border-s-2 border-primary ps-5">
                <figcaption className="text-sm font-semibold">بازخورد کوچ</figcaption>
                <blockquote className="mt-2 text-[15px] leading-8 text-muted">{SAMPLE.feedback}</blockquote>
              </figure>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}
