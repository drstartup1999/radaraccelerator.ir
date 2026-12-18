import { Badge, buttonVariants, Card, StatePanel } from '@radar/ui';
import { ClipboardList, ListChecks, Pencil } from 'lucide-react';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { BackLink } from '@/components/admin/users/bits';
import { CoachMeetingsTabs, CommunicationTabs } from '@/components/mentorship/tabs';
import { GatePage } from '@/components/workspace/gate-page';
import { companyNextStep, requireModule } from '@/components/workspace/workspace-route';
import { formatJalaliDate, formatJalaliDateTime } from '@/lib/format';
import { getCalendarEvent, getMeetingRecord, getMeetingRecords } from '@/lib/server-api';
import { calendarOf, spanText } from './dates';
import { ActionList, MeetingRecordEditor } from './meeting-record';
import { CALENDAR_API, CALENDAR_HOME, eventHref, recordEditHref, type CalendarKind } from './paths';

/** Meeting records pages (6.4d, P-52): the list beside the calendar and the record editor on a meeting. */

const UUID = /^[0-9a-f-]{36}$/i;
const day = (iso: string) => formatJalaliDate(new Date(iso), { dateStyle: 'medium' });
const n = (x: number) => x.toLocaleString('fa-IR');

function Failed({ what }: { what: string }) {
  return (
    <Card role="alert" className="px-6 py-14 text-center">
      <div className="font-semibold text-text-strong">{what} بارگذاری نشد</div>
      <p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p>
    </Card>
  );
}

function Section({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{title}{count ? <span className="ms-2 text-sm font-normal text-muted">({n(count)})</span> : null}</h2>
      {children}
    </section>
  );
}

const TEXT = {
  coach: { title: 'جلسات و هماهنگی', lead: 'صورت‌جلسه‌ی جلسه‌های شرکت‌ها، تصمیم‌ها و اقدام‌های توافق‌شده تا انجام شدن.' },
  company: { title: 'ارتباطات و منتورینگ', lead: 'خلاصه‌ی جلسه‌ها با تیم شتاب‌دهنده و اقدام‌هایی که توافق شده است؛ اقدام‌های شرکت را این‌جا انجام‌شده علامت بزنید.' },
} as const;

export async function MeetingRecordsPage({ kind }: { kind: 'coach' | 'company' }) {
  let active = true;
  if (kind === 'company') {
    const { item } = await requireModule('company', 'company.communication', ['active', 'limited', 'locked']);
    if (item.state === 'locked') return <GatePage item={item} next={await companyNextStep()} />;
    active = item.state === 'active';
  } else {
    await requireModule('coach', 'coach.meetings');
  }
  const view = await getMeetingRecords(CALENDAR_API[kind]).catch(() => null);
  const company = kind === 'company';
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold md:text-[28px]">{TEXT[kind].title}</h1>
        <p className="mt-1 max-w-3xl text-muted">{TEXT[kind].lead}</p>
      </div>
      {company ? <CommunicationTabs active="records" mentors={active} /> : <CoachMeetingsTabs active="records" />}
      {!view ? <Failed what="صورت‌جلسه‌ها" /> : (
        <>
          {!company && view.pending.length ? (
            <Section title="جلسه‌های برگزارشده بدون صورت‌جلسه" count={view.pending.length}>
              <Card className="divide-y divide-border">
                {view.pending.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                    <div className="min-w-0">
                      <Link href={eventHref(kind, p.id)} className="font-medium text-text-strong hover:underline">{p.title}</Link>
                      <div className="mt-0.5 text-[13px] text-muted">{[p.company?.name, formatJalaliDateTime(new Date(p.startsAt))].filter(Boolean).join('، ')}</div>
                    </div>
                    <Link href={recordEditHref(kind, p.id)} className={buttonVariants({ variant: 'secondary' })}><Pencil aria-hidden /> نوشتن صورت‌جلسه</Link>
                  </div>
                ))}
              </Card>
            </Section>
          ) : null}
          <Section title={company ? 'اقدام‌های باز' : 'اقدام‌های باز شرکت‌ها و تیم'} count={view.actions.length}>
            {view.actions.length ? (
              <Card className="px-5"><ActionList kind={kind} actions={view.actions} showCompany={!company} /></Card>
            ) : (
              <Card><StatePanel icon={<ListChecks aria-hidden />} title="اقدام بازی نیست" description={company ? 'اقدام‌هایی که در جلسه‌ها توافق می‌شود این‌جا می‌آید تا پیگیری شود.' : 'اقدام‌های صورت‌جلسه‌ها تا انجام شدن این‌جا می‌مانند.'} /></Card>
            )}
          </Section>
          <Section title="صورت‌جلسه‌ها" count={view.records.length}>
            {view.records.length ? (
              <Card className="divide-y divide-border">
                {view.records.map((r) => (
                  <Link key={r.event.id} href={eventHref(kind, r.event.id)} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-4 hover:bg-surface-2/60">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-text-strong">{r.event.title}</span>
                        {!company ? (r.shared ? <Badge tone="success" dot>اشتراک‌گذاشته</Badge> : <Badge tone="warning" dot>پیش‌نویس</Badge>) : null}
                      </div>
                      <div className="mt-0.5 text-[13px] text-muted">{[!company ? r.company?.name : null, `جلسه‌ی ${day(r.event.startsAt)}`].filter(Boolean).join('، ')}</div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
                      {r.actions ? <span>{n(r.actions)} اقدام، {n(r.openActions)} باز</span> : <span>بدون اقدام</span>}
                      {r.overdueActions ? <Badge tone="danger">{n(r.overdueActions)} گذشته از مهلت</Badge> : null}
                    </div>
                  </Link>
                ))}
              </Card>
            ) : (
              <Card>
                <StatePanel
                  icon={<ClipboardList aria-hidden />}
                  title="هنوز صورت‌جلسه‌ای نیست"
                  description={company ? 'بعد از هر جلسه، تیم شتاب‌دهنده خلاصه و اقدام‌های توافق‌شده را این‌جا با شما به اشتراک می‌گذارد.' : 'از صفحه‌ی هر جلسه‌ی برگزارشده با یک شرکت، صورت‌جلسه بنویسید.'}
                  action={company ? undefined : <Link href={CALENDAR_HOME[kind]} className={buttonVariants({ variant: 'secondary' })}>رفتن به تقویم</Link>}
                />
              </Card>
            )}
          </Section>
        </>
      )}
    </div>
  );
}

export async function MeetingRecordEditPage({ kind, eventId }: { kind: Extract<CalendarKind, 'admin' | 'coach'>; eventId: string }) {
  const { me } = await requireModule(kind, kind === 'admin' ? 'admin.programs' : 'coach.meetings');
  if (!UUID.test(eventId)) notFound();
  const [event, state] = await Promise.all([getCalendarEvent(CALENDAR_API[kind], eventId).catch(() => undefined), getMeetingRecord(CALENDAR_API[kind], eventId).catch(() => undefined)]);
  if (event === null || state === null) notFound();
  if (state && !state.canRecord) redirect(eventHref(kind, eventId));
  return (
    <div className="space-y-6">
      <BackLink href={eventHref(kind, eventId)}>{event?.title ?? 'جلسه'}</BackLink>
      <div>
        <h1 className="text-2xl font-bold md:text-[28px]">{state?.record ? 'ویرایش صورت‌جلسه' : 'صورت‌جلسه'}</h1>
        {event ? <p className="mt-1 text-muted">{[event.title, event.company?.name, spanText(event.startsAt, event.endsAt, calendarOf(me))].filter(Boolean).join('، ')}</p> : null}
      </div>
      {event && state ? <MeetingRecordEditor kind={kind} eventId={eventId} initial={state} /> : <Failed what="صورت‌جلسه" />}
    </div>
  );
}
