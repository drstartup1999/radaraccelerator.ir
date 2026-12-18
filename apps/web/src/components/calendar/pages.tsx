import { buttonVariants, Card } from '@radar/ui';
import { Plus, Tags } from 'lucide-react';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { BackLink } from '@/components/admin/users/bits';
import { AdminProgramsTabs } from '@/components/learning/bits';
import { requireModule } from '@/components/workspace/workspace-route';
import { getCalendar, getCalendarEvent, getCalendarOptions } from '@/lib/server-api';
import { CalendarBoard } from './board';
import { isYmd, rangeFor, today, VIEWS, type CalendarMode, type CalendarSystem } from './dates';
import { EventDetail } from './event-detail';
import { EventForm } from './event-form';
import { CALENDAR_API, CALENDAR_HOME, EVENT_TYPES_HREF, eventHref, newEventHref, type CalendarKind } from './paths';

/** Server pages of the calendar, shared by the admin and coach workspaces (6.3, P-47). */

export type CalendarSearch = { view?: string; date?: string; program?: string; company?: string; type?: string; person?: string; status?: string; conflicts?: string; tasks?: string };

const UUID = /^[0-9a-f-]{36}$/i;
const NAV = { admin: ['admin', 'admin.programs'], coach: ['coach', 'coach.meetings'] } as const;
const gate = (kind: CalendarKind) => requireModule(NAV[kind][0], NAV[kind][1]);
const calOf = (me: { preferences?: { calendar?: string } }): CalendarSystem => (me.preferences?.calendar === 'gregorian' ? 'gregorian' : 'jalali');
const id = (v?: string) => (v && UUID.test(v) ? v : undefined);

function Failed({ what }: { what: string }) {
  return (
    <Card role="alert" className="px-6 py-14 text-center">
      <div className="font-semibold text-text-strong">{what} بارگذاری نشد</div>
      <p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p>
    </Card>
  );
}

function Header({ kind, actions }: { kind: CalendarKind; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-[28px]">{kind === 'admin' ? 'برنامه‌ها و فعالیت‌ها' : 'جلسات و هماهنگی'}</h1>
        <p className="mt-1 max-w-3xl text-muted">
          {kind === 'admin'
            ? 'تقویم یکپارچه‌ی پلتفرم: جلسه‌ها، مصاحبه‌ها، ارزیابی‌ها و کلاس‌های همه‌ی برنامه‌ها، با مهلت وظایف شرکت‌ها.'
            : 'رویدادهای برنامه‌های شما، از جمله جلسه‌های کوچ‌های دیگر، و مهلت وظایف شرکت‌ها؛ رویدادهای خودتان را می‌سازید و مدیریت می‌کنید.'}
        </p>
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export async function CalendarHome({ kind, search }: { kind: CalendarKind; search: CalendarSearch }) {
  const { me } = await gate(kind);
  const cal = calOf(me);
  const mode: CalendarMode = (VIEWS as readonly string[]).includes(search.view ?? '') ? (search.view as CalendarMode) : 'month';
  const anchor = isYmd(search.date) ? search.date : today();
  const r = rangeFor(mode, anchor, cal);
  const view = await getCalendar(CALENDAR_API[kind], {
    from: r.from,
    to: r.to,
    programId: id(search.program),
    companyId: id(search.company),
    typeId: id(search.type),
    personId: id(search.person),
    status: ['scheduled', 'completed', 'cancelled'].includes(search.status ?? '') ? search.status : undefined,
    conflicts: search.conflicts === '1' ? '1' : undefined,
    tasks: search.tasks === '0' ? '0' : undefined,
  }).catch(() => null);
  const actions = (
    <>
      {view?.canManageTypes ? <Link href={EVENT_TYPES_HREF} className={buttonVariants({ variant: 'secondary' })}><Tags aria-hidden /> نوع‌های رویداد</Link> : null}
      {view?.canCreate ? <Link href={newEventHref(kind, mode === 'day' ? anchor : undefined)} className={buttonVariants()}><Plus aria-hidden /> رویداد تازه</Link> : null}
    </>
  );
  return (
    <div className="space-y-6">
      <Header kind={kind} actions={actions} />
      {kind === 'admin' ? <AdminProgramsTabs active="calendar" /> : null}
      {view ? <CalendarBoard kind={kind} view={view} mode={mode} anchor={anchor} cal={cal} /> : <Failed what="تقویم" />}
    </div>
  );
}

export async function NewEvent({ kind, date }: { kind: CalendarKind; date?: string }) {
  const { me } = await gate(kind);
  const options = await getCalendarOptions(CALENDAR_API[kind]).catch(() => null);
  if (options && (!options.programs.length && options.programRequired)) redirect(CALENDAR_HOME[kind]);
  return (
    <div className="space-y-6">
      <BackLink href={CALENDAR_HOME[kind]}>تقویم</BackLink>
      <div>
        <h1 className="text-2xl font-bold md:text-[28px]">رویداد تازه</h1>
        <p className="mt-1 text-muted">اگر زمان با رویداد دیگری از همین افراد یا شرکت هم‌پوشانی داشته باشد، پیش از ذخیره هشدار می‌گیرید.</p>
      </div>
      {options ? <EventForm kind={kind} options={options} cal={calOf(me)} defaultDay={date} me={me.id} /> : <Failed what="فرم رویداد" />}
    </div>
  );
}

export async function EventPage({ kind, eventId }: { kind: CalendarKind; eventId: string }) {
  const { me } = await gate(kind);
  if (!UUID.test(eventId)) notFound();
  let event;
  try {
    event = await getCalendarEvent(CALENDAR_API[kind], eventId);
  } catch {
    return (
      <div className="space-y-6">
        <BackLink href={CALENDAR_HOME[kind]}>تقویم</BackLink>
        <Failed what="رویداد" />
      </div>
    );
  }
  if (!event) notFound();
  return (
    <div className="space-y-6">
      <BackLink href={CALENDAR_HOME[kind]}>تقویم</BackLink>
      <EventDetail kind={kind} event={event} cal={calOf(me)} />
    </div>
  );
}

export async function EditEvent({ kind, eventId }: { kind: CalendarKind; eventId: string }) {
  const { me } = await gate(kind);
  if (!UUID.test(eventId)) notFound();
  const [event, options] = await Promise.all([getCalendarEvent(CALENDAR_API[kind], eventId).catch(() => undefined), getCalendarOptions(CALENDAR_API[kind]).catch(() => null)]);
  if (event === null) notFound();
  if (event && !event.canManage) redirect(eventHref(kind, eventId));
  return (
    <div className="space-y-6">
      <BackLink href={eventHref(kind, eventId)}>{event?.title ?? 'رویداد'}</BackLink>
      <div>
        <h1 className="text-2xl font-bold md:text-[28px]">ویرایش رویداد</h1>
        <p className="mt-1 text-muted">هر تغییر با نام شما در سابقه‌ی رویداد می‌ماند؛ برای تغییر زمان، دلیلش را بنویسید.</p>
      </div>
      {event && options ? <EventForm kind={kind} options={options} event={event} cal={calOf(me)} me={me.id} /> : <Failed what="رویداد" />}
    </div>
  );
}
