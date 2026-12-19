import { MENTORSHIP_STATUS_LABELS, type MentorCard, type MentorProfileView, type MentorshipRequestRow, type MentorshipStatus } from '@radar/contracts';
import { Avatar, Badge, Card, StatePanel } from '@radar/ui';
import { ChevronLeft, Handshake, Languages, Sparkles } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { formatJalaliDate, toPersianDigits } from '@/lib/format';
import { requestHref, type MentorshipKind } from './paths';

const TONE: Record<MentorshipStatus, 'warning' | 'success' | 'danger'> = { pending: 'warning', approved: 'success', rejected: 'danger' };

export function MentorshipStatusBadge({ status }: { status: MentorshipStatus }) {
  return <Badge tone={TONE[status]} dot>{MENTORSHIP_STATUS_LABELS[status]}</Badge>;
}

export const day = (iso: string) => formatJalaliDate(new Date(iso), { dateStyle: 'medium' });
export const n = (v: number) => toPersianDigits(String(v));

/** Expertise, languages and experience of a mentor, as compact facts. */
export function ProfileFacts({ p }: { p: MentorProfileView }) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {p.expertise.map((x) => <Badge key={x} tone="primary">{x}</Badge>)}
      </div>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
        {p.experienceYears !== null ? <span className="inline-flex items-center gap-1"><Sparkles className="size-3.5" aria-hidden />{`${n(p.experienceYears)} سال تجربه`}</span> : null}
        {p.languages.length ? <span className="inline-flex items-center gap-1"><Languages className="size-3.5" aria-hidden />{p.languages.join('، ')}</span> : null}
      </p>
    </div>
  );
}

export function MentorCardView({ m, action }: { m: MentorCard; action?: ReactNode }) {
  return (
    <Card className="flex h-full flex-col gap-4 p-5">
      <div className="flex items-start gap-3">
        <Avatar name={m.name} size={48} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-base font-semibold text-text-strong">{m.name}</h2>
          <p className="mt-0.5 text-sm text-muted">{m.profile?.headline ?? 'پروفایل حرفه‌ای هنوز تکمیل نشده است.'}</p>
        </div>
        {m.profile && !m.profile.available ? <Badge tone="neutral">فعلاً درخواست تازه نمی‌پذیرد</Badge> : null}
      </div>
      {m.profile ? <ProfileFacts p={m.profile} /> : null}
      {m.profile?.bio ? <p className="line-clamp-4 text-sm leading-7 text-text">{m.profile.bio}</p> : null}
      {m.profile?.background ? (
        <details className="text-sm">
          <summary className="cursor-pointer font-medium text-link">سابقه‌ی حرفه‌ای</summary>
          <p className="mt-2 whitespace-pre-line leading-7 text-text">{m.profile.background}</p>
        </details>
      ) : null}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-[13px] text-muted">
        <span>{m.active ? `${n(m.active)} منتورینگ فعال` : 'بدون منتورینگ فعال'}</span>
        {action}
      </div>
    </Card>
  );
}

export function RequestRows({ kind, rows, empty }: { kind: MentorshipKind; rows: MentorshipRequestRow[]; empty: { title: string; text: string } }) {
  if (!rows.length) return <Card><StatePanel icon={<Handshake aria-hidden />} title={empty.title} description={empty.text} /></Card>;
  return (
    <Card className="min-w-0 overflow-hidden p-0">
      <ul className="divide-y divide-border">
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={requestHref(kind, r.id)} className="group flex items-center gap-3 px-5 py-4 hover:bg-surface-2/60">
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-text-strong">{r.topic}</span>
                  <MentorshipStatusBadge status={r.status} />
                  {r.source === 'coach' ? <Badge tone="neutral">پیشنهاد کوچ</Badge> : null}
                </span>
                <span className="mt-1 block text-[13px] text-muted">
                  {[kind === 'company' ? null : r.company.name, r.mentor ? `منتور: ${r.mentor.name}` : 'منتظر پیشنهاد منتور', kind === 'coach' ? r.program.name : null, `ثبت ${day(r.createdAt)}`].filter(Boolean).join('، ')}
                </span>
                {r.status === 'approved' ? (
                  <span className="mt-0.5 block text-[13px] text-muted">{r.sessions ? `${n(r.sessions)} جلسه` : 'هنوز جلسه‌ای زمان‌بندی نشده'}{r.nextSession ? `، جلسه‌ی بعد ${day(r.nextSession)}` : ''}</span>
                ) : null}
              </span>
              <ChevronLeft className="size-4 shrink-0 text-muted transition-transform group-hover:-translate-x-0.5" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function Failed({ what }: { what: string }) {
  return (
    <Card role="alert" className="px-6 py-14 text-center">
      <div className="font-semibold text-text-strong">{what} بارگذاری نشد</div>
      <p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p>
    </Card>
  );
}

/** Mentor dashboard card (Mentor §3.1): requests waiting, active mentorships, sessions without a report and open follow-ups. */
export function MentorshipSummaryCard({ s }: { s: import('@radar/contracts').MentorshipSummary | null }) {
  const rows = s
    ? [
        { label: 'درخواست در انتظار پاسخ شما', value: s.pending, href: '/mentor/sessions/requests?status=pending' },
        { label: 'منتورینگ فعال', value: s.active, href: '/mentor/companies' },
        { label: 'جلسه‌ی برگزارشده بدون گزارش', value: s.unreported, href: '/mentor/sessions/requests?status=approved' },
        { label: 'پیگیری باز', value: s.openFollowUps, href: '/mentor/sessions/requests?status=approved' },
      ]
    : [];
  return (
    <Card className="min-w-0">
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold">منتورینگ</h2>
          <p className="mt-0.5 text-sm text-muted">درخواست‌ها، شرکت‌ها و گزارش جلسه‌ها.</p>
        </div>
        <Link href="/mentor/profile" className="shrink-0 text-sm font-medium text-link hover:underline">پروفایل حرفه‌ای</Link>
      </div>
      {s ? (
        <ul className="divide-y divide-border">
          {rows.map((r) => (
            <li key={r.label}>
              <Link href={r.href} className="group flex items-center justify-between gap-3 px-5 py-3 hover:bg-surface-2/60">
                <span className="text-sm">{r.label}</span>
                <span className="flex items-center gap-2"><span className={r.value ? 'font-semibold text-text-strong tabular-nums' : 'text-muted tabular-nums'}>{n(r.value)}</span><ChevronLeft className="size-4 text-muted" aria-hidden /></span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p role="alert" className="px-5 py-6 text-sm text-muted">منتورینگ بارگذاری نشد؛ صفحه را دوباره باز کنید.</p>}
    </Card>
  );
}
