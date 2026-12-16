import { Badge, buttonVariants, Card, cn } from '@radar/ui';
import {
  ArrowLeft, Bell, Building2, CalendarDays, ChartLine, GraduationCap, LayoutDashboard, ListChecks, MessagesSquare,
} from 'lucide-react';
import { Logo } from '../logo';
import { ChevronField, ChevronMark } from './motifs';
import { MobileBar, NAV, phaseIndex, SAMPLE, SampleTag, TaskTone } from './parts';

/**
 * Direction B — «هندسی»: the logo's chevron geometry becomes the graphic language. Large blocks of
 * brand blue with black text, chevron-shaped progress steps, bigger numbers, orange only as a marker.
 */
const ICONS = [LayoutDashboard, Building2, GraduationCap, ListChecks, MessagesSquare, ChartLine];

/** Chevron-shaped step (points toward the reading direction, i.e. left in RTL). */
function ChevronStep({ label, state, first }: { label: string; state: 'done' | 'current' | 'todo'; first: boolean }) {
  return (
    <div
      className={cn(
        'flex h-12 min-w-0 flex-1 items-center justify-center px-6 text-[13px] font-semibold',
        state === 'done' && 'bg-primary text-on-primary',
        state === 'current' && 'bg-white text-black',
        state === 'todo' && 'bg-white/10 text-white/70',
      )}
      style={{
        clipPath: first
          ? 'polygon(100% 0, 14px 0, 0 50%, 14px 100%, 100% 100%)'
          : 'polygon(100% 0, 14px 0, 0 50%, 14px 100%, 100% 100%, calc(100% - 14px) 50%)',
      }}
    >
      <span className="truncate">{label}</span>
    </div>
  );
}

export function GeometricHome() {
  return (
    <div className="min-h-dvh bg-bg">
      <header className="mx-auto flex h-[76px] max-w-[1240px] items-center gap-8 px-5 md:px-8">
        <Logo name="رادار" tagline="شتابدهنده آنلاین اتاق بازرگانی اصفهان" />
        <nav className="hidden flex-1 gap-6 text-[14.5px] font-medium lg:flex">
          {['درباره ما', 'برنامه‌ها', 'خدمات', 'منابع و محتوا', 'اخبار و بلاگ', 'تماس با ما'].map((n) => (
            <span key={n}>{n}</span>
          ))}
        </nav>
        <span className={cn(buttonVariants({ variant: 'secondary', size: 'sm' }), 'ms-auto lg:ms-0')}>ورود</span>
      </header>

      <section className="px-3 md:px-5">
        <div className="relative mx-auto max-w-[1360px] overflow-hidden rounded-[28px] bg-primary text-on-primary">
          <ChevronField className="pointer-events-none absolute -start-16 -top-6 w-[640px] opacity-60" stroke="#000" />
          <div className="relative grid gap-10 px-6 py-14 md:grid-cols-[1.3fr_1fr] md:px-14 md:py-24">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-black px-3 py-1 text-xs font-semibold text-white">
                <ChevronMark className="size-3.5 text-accent" /> ثبت‌نام دوره‌ی نمونه
              </span>
              <h1 className="mt-6 text-[38px] font-black leading-[1.25] text-black md:text-[64px]">صادرات را جدی شروع کنید</h1>
              <p className="mt-5 max-w-[46ch] text-[17px] leading-9 text-black/75">
                [جای‌گذار] یک جمله‌ی معرفی از بخش محتوا: آموزش، کوچینگ و منتورینگ برای شرکت‌هایی که می‌خواهند وارد بازار جهانی شوند.
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <span className="inline-flex h-12 items-center gap-2 rounded-control bg-black px-6 font-semibold text-white">شروع درخواست <ArrowLeft className="size-[18px]" aria-hidden /></span>
                <span className="inline-flex h-12 items-center rounded-control border-2 border-black px-6 font-semibold text-black">برنامه‌ها</span>
              </div>
            </div>
            <div className="hidden self-end md:block">
              <div className="rounded-[20px] bg-white/85 p-6 text-black shadow-pop backdrop-blur">
                <div className="flex items-center justify-between text-sm"><span className="font-semibold">مسیر شرکت شما</span><SampleTag className="border-black/30 text-black/60" /></div>
                <ol className="mt-5 space-y-3">
                  {SAMPLE.phases.map((p, i) => (
                    <li key={p} className="flex items-center gap-3">
                      <span className={cn('grid size-8 place-items-center rounded-[9px] text-sm font-bold', i < 2 ? 'bg-black text-white' : 'bg-black/10')}>{(i + 1).toLocaleString('fa-IR')}</span>
                      <span className={i < 2 ? 'font-semibold' : 'text-black/60'}>{p}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1240px] px-5 py-20 md:px-8">
        <div className="flex items-center gap-3">
          <ChevronMark className="size-6 text-accent" />
          <h2 className="text-2xl font-black md:text-[34px]">چطور کار می‌کند</h2>
          <SampleTag className="ms-auto" />
        </div>
        <div className="mt-10 grid gap-4 md:grid-cols-4">
          {SAMPLE.steps.map((s, i) => (
            <Card key={s.title} className="rounded-[18px] p-6">
              <div className="text-[40px] font-black leading-none text-primary tabular">{(i + 1).toLocaleString('fa-IR')}</div>
              <h3 className="mt-5 font-bold">{s.title}</h3>
              <p className="mt-2 text-sm leading-7 text-muted">{s.text}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1240px] px-5 pb-20 md:px-8">
        <div className="grid gap-4 md:grid-cols-2">
          {SAMPLE.programs.map((p, i) => (
            <div key={p.title} className={cn('flex flex-col justify-between rounded-[20px] p-7', i === 0 ? 'bg-text-strong text-bg' : 'border border-border bg-surface')}>
              <Badge tone={i === 0 ? 'primary' : 'neutral'} className="self-start">{p.status}</Badge>
              <div className="mt-10 text-xl font-bold">{p.title}</div>
              <div className={cn('mt-1 text-sm', i === 0 ? 'opacity-70' : 'text-muted')}>{p.meta}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function GeometricDashboard() {
  const current = phaseIndex();
  return (
    <div className="min-h-dvh bg-bg lg:flex">
      <aside className="hidden w-[248px] shrink-0 flex-col bg-surface px-4 py-6 lg:flex lg:border-e lg:border-border">
        <Logo name="رادار" />
        <nav className="mt-10 grid gap-1.5">
          {NAV.map((n, i) => {
            const Icon = ICONS[i]!;
            return (
              <span key={n} className={cn('flex h-11 items-center gap-3 rounded-[12px] px-3 text-[14px] font-medium', i === 0 ? 'bg-primary text-on-primary' : 'text-text')}>
                <Icon className="size-[19px]" strokeWidth={2} aria-hidden />
                {n}
              </span>
            );
          })}
        </nav>
        <div className="mt-auto rounded-[16px] bg-surface-2 p-4 text-sm">
          <div className="font-semibold">{SAMPLE.company}</div>
          <div className="mt-0.5 text-muted">{SAMPLE.program}</div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <MobileBar />
        <main className="mx-auto max-w-[1140px] space-y-6 px-4 py-6 md:px-8 md:py-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-[26px] font-black md:text-[32px]">داشبورد</h1>
            <div className="flex items-center gap-3">
              <SampleTag />
              <Bell className="hidden size-5 text-muted lg:block" aria-hidden />
            </div>
          </div>

          <div className="relative overflow-hidden rounded-[22px] border border-transparent bg-[#0B1215] p-6 text-white dark:border-border md:p-8">
            <ChevronField className="pointer-events-none absolute -end-10 -top-10 w-[420px] text-primary opacity-40" />
            <div className="relative">
              <div className="text-sm opacity-70">{SAMPLE.phase.current}</div>
              <div className="mt-1 text-2xl font-black text-white md:text-[30px]">{SAMPLE.phase.title}</div>
              <div className="mt-6 hidden gap-1 md:flex">
                {SAMPLE.phases.map((p, i) => (
                  <ChevronStep key={p} label={p} first={i === 0} state={i < current ? 'done' : i === current ? 'current' : 'todo'} />
                ))}
              </div>
              <div className="mt-6 h-2 overflow-hidden rounded-full bg-white/15 md:hidden">
                <div className="h-full rounded-full bg-primary" style={{ width: `${SAMPLE.phase.progress}%` }} />
              </div>
              <span className="mt-6 inline-flex h-11 items-center gap-2 rounded-control bg-primary px-5 font-semibold text-on-primary">ادامه‌ی کارهای این فاز <ArrowLeft className="size-[18px]" aria-hidden /></span>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {SAMPLE.stats.map((s, i) => (
              <Card key={s.label} className="rounded-[18px] p-5">
                <div className="flex items-center justify-between text-sm text-muted">{s.label}{i === 0 ? <ChevronMark className="size-4 text-accent" /> : null}</div>
                <div className="mt-3 text-[30px] font-black tabular">{s.value}</div>
              </Card>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
            <Card className="rounded-[18px] p-2">
              <h2 className="px-4 pb-2 pt-4 text-lg font-bold">وظایف پیش رو</h2>
              <ul className="space-y-1.5 p-2">
                {SAMPLE.tasks.map((t) => (
                  <li key={t.title} className="flex flex-wrap items-center gap-3 rounded-[14px] bg-surface-2 px-4 py-3.5">
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold">{t.title}</div>
                      <div className="text-sm text-muted">مهلت: {t.due}</div>
                    </div>
                    <TaskTone tone={t.tone}>{t.status}</TaskTone>
                  </li>
                ))}
              </ul>
            </Card>
            <div className="space-y-6">
              <Card className="rounded-[18px] p-5">
                <h2 className="text-lg font-bold">جلسات پیش رو</h2>
                <ul className="mt-4 space-y-4">
                  {SAMPLE.meetings.map((m) => (
                    <li key={m.title} className="flex gap-3">
                      <span className="grid size-11 shrink-0 place-items-center rounded-[12px] bg-primary text-on-primary"><CalendarDays className="size-5" aria-hidden /></span>
                      <div>
                        <div className="font-semibold">{m.title}</div>
                        <div className="text-sm text-muted">{m.who} · {m.when}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
              <Card className="rounded-[18px] border-s-4 border-s-accent p-5">
                <h2 className="font-bold">آخرین بازخورد کوچ</h2>
                <p className="mt-3 text-[15px] leading-8 text-muted">{SAMPLE.feedback}</p>
              </Card>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
