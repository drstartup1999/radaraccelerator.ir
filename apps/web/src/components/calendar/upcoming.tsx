import type { CalendarEventItem } from '@radar/contracts';
import { Card, cn } from '@radar/ui';
import { CalendarDays, ChevronLeft, MapPin, Video } from 'lucide-react';
import Link from 'next/link';
import { spanText, type CalendarSystem } from './dates';
import { CALENDAR_HOME, eventHref, type CalendarKind } from './paths';
import { TONE_DOT } from './tones';

/**
 * «Upcoming meetings» card for workspace dashboards (calendar spec §7; Company spec §15, Coach/Mentor/Council
 * dashboards). `items` null = the calendar could not be read.
 */
export function UpcomingEvents({ kind, items, cal, lead }: { kind: CalendarKind; items: CalendarEventItem[] | null; cal: CalendarSystem; lead?: string }) {
  return (
    <Card className="min-w-0">
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold">جلسات پیش رو</h2>
          <p className="mt-0.5 text-sm text-muted">{lead ?? 'رویدادهایی که در آن‌ها حضور دارید یا مسئولشان هستید.'}</p>
        </div>
        <Link href={CALENDAR_HOME[kind]} className="shrink-0 text-sm font-medium text-link hover:underline">تقویم</Link>
      </div>
      {items === null ? (
        <p role="alert" className="px-5 py-6 text-sm text-muted">جلسات بارگذاری نشد؛ صفحه را دوباره باز کنید.</p>
      ) : items.length ? (
        <ul className="divide-y divide-border">
          {items.map((e) => (
            <li key={e.id}>
              <Link href={eventHref(kind, e.id)} className="group flex items-start gap-3 px-5 py-3.5 hover:bg-surface-2/60">
                <span className={cn('mt-2 size-2.5 shrink-0 rounded-full', TONE_DOT[e.type.tone])} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-text-strong">{e.title}</span>
                  <span className="block text-[13px] text-muted">{spanText(e.startsAt, e.endsAt, cal)}</span>
                  <span className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-muted">
                    {e.meetingUrl ? <Video className="size-3.5 shrink-0" aria-hidden /> : e.location ? <MapPin className="size-3.5 shrink-0" aria-hidden /> : null}
                    <span className="truncate">{[e.type.label, kind === 'company' ? null : e.company?.name, e.location || (e.meetingUrl ? 'جلسه‌ی آنلاین' : '')].filter(Boolean).join('، ')}</span>
                  </span>
                </span>
                <ChevronLeft className="mt-1 size-4 shrink-0 text-muted transition-transform group-hover:-translate-x-0.5" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex items-center gap-3 px-5 py-6 text-sm text-muted">
          <CalendarDays className="size-5 shrink-0" aria-hidden />
          جلسه‌ی پیش رویی در تقویم نیست.
        </div>
      )}
    </Card>
  );
}
