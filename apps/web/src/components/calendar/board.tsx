'use client';

import { EVENT_STATUS_LABELS, EVENT_STATUSES, type CalendarEventItem, type CalendarTaskItem, type CalendarView, type EventTone } from '@radar/contracts';
import { Badge, buttonVariants, Card, Checkbox, cn, Select } from '@radar/ui';
import { CalendarDays, ChevronLeft, ChevronRight, ListChecks, MapPin, SlidersHorizontal, TriangleAlert, Video } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState, useTransition } from 'react';
import { api } from '@/lib/client-api';
import { toPersianDigits } from '@/lib/format';
import {
  addDays,
  dayNumber,
  dayTitle,
  eventDays,
  partsOf,
  periodTitle,
  rangeFor,
  shift,
  timeText,
  today,
  VIEW_LABELS,
  VIEWS,
  WEEKDAYS,
  WEEKDAYS_SHORT,
  type CalendarMode,
  type CalendarSystem,
} from './dates';
import { eventHref, taskHref, type CalendarKind } from './paths';

const n = (v: number) => toPersianDigits(String(v));

/** Event colours come from design tokens by tone (never raw colours). */
export const TONE_CHIP: Record<EventTone, string> = {
  primary: 'border-primary bg-primary-soft text-text-strong',
  accent: 'border-accent bg-accent-soft text-text-strong',
  success: 'border-success bg-success-soft text-text-strong',
  warning: 'border-warning bg-warning-soft text-text-strong',
  danger: 'border-danger bg-danger-soft text-text-strong',
  neutral: 'border-muted bg-surface-2 text-text-strong',
};
export const TONE_EDGE: Record<EventTone, string> = { primary: 'border-s-primary', accent: 'border-s-accent', success: 'border-s-success', warning: 'border-s-warning', danger: 'border-s-danger', neutral: 'border-s-muted' };
export const TONE_DOT: Record<EventTone, string> = { primary: 'bg-primary', accent: 'bg-accent', success: 'bg-success', warning: 'bg-warning', danger: 'bg-danger', neutral: 'bg-muted' };

type Item = { kind: 'event'; e: CalendarEventItem } | { kind: 'task'; t: CalendarTaskItem };

/** Events and tasks of each day of the range (events spanning days appear on each). */
function byDay(view: CalendarView): Map<string, Item[]> {
  const out = new Map<string, Item[]>();
  const push = (d: string, it: Item) => out.set(d, [...(out.get(d) ?? []), it]);
  for (const e of view.events) for (const d of eventDays(e.startsAt, e.endsAt, view.from, view.to)) push(d, { kind: 'event', e });
  for (const t of view.tasks) push(t.dueOn, { kind: 'task', t });
  return out;
}

/**
 * The unified calendar board (calendar spec §4): month, week, day and agenda views, Jalali or Gregorian,
 * filters for admins and coaches. Navigation and filters live in the URL, so every view can be linked.
 */
export function CalendarBoard({ kind, view, mode, anchor, cal }: { kind: CalendarKind; view: CalendarView; mode: CalendarMode; anchor: string; cal: CalendarSystem }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const [system, setSystem] = useState(cal);
  const [showFilters, setShowFilters] = useState(false);
  const days = useMemo(() => byDay(view), [view]);

  const go = (patch: Record<string, string | null>) => {
    const sp = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) sp.set(k, v);
      else sp.delete(k);
    }
    start(() => router.replace(sp.size ? `${pathname}?${sp}` : pathname, { scroll: false }));
  };
  const switchSystem = (c: CalendarSystem) => {
    setSystem(c);
    // The choice is the user's preference (calendar spec §3): saved, then the page re-renders in it.
    void api('/me/preferences', { method: 'PATCH', body: { calendar: c } })
      .catch(() => undefined)
      .finally(() => start(() => router.refresh()));
  };

  const filtered = ['program', 'company', 'type', 'person', 'status', 'conflicts'].some((k) => params.get(k));
  const usedTypes = view.types.filter((t) => view.events.some((e) => e.type.id === t.id));
  const conflicts = view.events.filter((e) => e.conflict).length;

  return (
    <Card className="min-w-0 overflow-hidden p-0">
      <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-2">
          <button type="button" onClick={() => go({ date: shift(mode, anchor, -1, system) })} className={buttonVariants({ variant: 'secondary', size: 'icon' })} aria-label="قبلی">
            <ChevronRight aria-hidden />
          </button>
          <button type="button" onClick={() => go({ date: shift(mode, anchor, 1, system) })} className={buttonVariants({ variant: 'secondary', size: 'icon' })} aria-label="بعدی">
            <ChevronLeft aria-hidden />
          </button>
          <button type="button" onClick={() => go({ date: null })} className={buttonVariants({ variant: 'ghost' })}>امروز</button>
          <h2 className="ms-1 min-w-0 truncate text-lg font-semibold text-text-strong md:text-xl" aria-live="polite">{periodTitle(mode, anchor, system)}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented label="نمای تقویم" value={mode} options={VIEWS.map((v) => ({ value: v, label: VIEW_LABELS[v] }))} onChange={(v) => go({ view: v === 'month' ? null : v })} />
          <Segmented label="نوع تقویم" value={system} options={[{ value: 'jalali', label: 'شمسی' }, { value: 'gregorian', label: 'میلادی' }]} onChange={(v) => switchSystem(v as CalendarSystem)} />
          <button type="button" onClick={() => setShowFilters((s) => !s)} aria-expanded={showFilters} className={cn(buttonVariants({ variant: filtered ? 'primary' : 'secondary' }), 'lg:hidden')}>
            <SlidersHorizontal aria-hidden /> فیلترها
          </button>
        </div>
      </div>

      <div className={cn('flex-wrap items-center gap-2 border-b border-border bg-surface-2/40 px-4 py-3', showFilters ? 'flex' : 'hidden lg:flex')}>
        <FilterSelect label="برنامه" value={params.get('program') ?? ''} onChange={(v) => go({ program: v })} all="همه‌ی برنامه‌ها" options={view.filters.programs} />
        <FilterSelect label="شرکت" value={params.get('company') ?? ''} onChange={(v) => go({ company: v })} all="همه‌ی شرکت‌ها" options={view.filters.companies} />
        <FilterSelect label="کوچ، منتور یا ارزیاب" value={params.get('person') ?? ''} onChange={(v) => go({ person: v })} all="همه‌ی افراد" options={view.filters.people.map((p) => ({ id: p.id, name: `${p.name} (${p.roles})` }))} />
        <FilterSelect label="نوع رویداد" value={params.get('type') ?? ''} onChange={(v) => go({ type: v })} all="همه‌ی نوع‌ها" options={view.types.filter((t) => !t.archived || params.get('type') === t.id).map((t) => ({ id: t.id, name: t.label }))} />
        <FilterSelect label="وضعیت" value={params.get('status') ?? ''} onChange={(v) => go({ status: v })} all="همه‌ی وضعیت‌ها" options={EVENT_STATUSES.map((s) => ({ id: s, name: EVENT_STATUS_LABELS[s] }))} />
        <Checkbox label="فقط هم‌پوشانی‌ها" checked={params.get('conflicts') === '1'} onChange={(e) => go({ conflicts: e.target.checked ? '1' : null })} />
        <Checkbox label="نمایش وظایف" checked={params.get('tasks') !== '0'} onChange={(e) => go({ tasks: e.target.checked ? null : '0' })} />
        {filtered ? (
          <button type="button" className="min-h-11 px-2 text-sm font-medium text-link hover:underline" onClick={() => go({ program: null, company: null, type: null, person: null, status: null, conflicts: null })}>
            پاک کردن فیلترها
          </button>
        ) : null}
      </div>

      {usedTypes.length || view.tasks.length || conflicts ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 pt-3 text-[13px] text-muted" aria-label="راهنمای رنگ‌ها">
          {usedTypes.map((t) => (
            <span key={t.id} className="inline-flex items-center gap-1.5"><span className={cn('size-2.5 rounded-full', TONE_DOT[t.tone])} aria-hidden />{t.label}</span>
          ))}
          {view.tasks.length ? <span className="inline-flex items-center gap-1.5"><ListChecks className="size-3.5" aria-hidden />مهلت وظیفه</span> : null}
          {conflicts ? <span className="inline-flex items-center gap-1.5 text-warning"><TriangleAlert className="size-3.5" aria-hidden />{n(conflicts)} رویداد هم‌پوشان</span> : null}
        </div>
      ) : null}

      <div className={cn('p-4 transition-opacity', pending && 'opacity-60')} aria-busy={pending}>
        {mode === 'month' ? <MonthView kind={kind} view={view} days={days} anchor={anchor} cal={system} onDay={(d) => go({ view: 'day', date: d })} /> : null}
        {mode === 'week' || mode === 'day' ? <TimeView kind={kind} view={view} days={days} mode={mode} cal={system} onDay={(d) => go({ view: 'day', date: d })} /> : null}
        {mode === 'agenda' ? <AgendaView kind={kind} view={view} days={days} cal={system} /> : null}
      </div>
    </Card>
  );
}

function Segmented({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-control border border-border bg-surface p-0.5">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => o.value !== value && onChange(o.value)} className={cn('min-h-10 rounded-[8px] px-3 text-sm transition-colors', o.value === value ? 'bg-primary font-semibold text-black' : 'text-muted hover:bg-surface-2 hover:text-text')}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function FilterSelect({ label, value, onChange, all, options }: { label: string; value: string; onChange: (v: string) => void; all: string; options: { id: string; name: string }[] }) {
  if (!options.length) return null;
  return (
    <Select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="w-full sm:w-auto sm:min-w-44 sm:max-w-60">
      <option value="">{all}</option>
      {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
    </Select>
  );
}

/** One event as a compact chip. */
function EventChip({ kind, e, showTime = true }: { kind: CalendarKind; e: CalendarEventItem; showTime?: boolean }) {
  const cancelled = e.status === 'cancelled';
  return (
    <Link
      href={eventHref(kind, e.id)}
      className={cn('flex min-w-0 items-center gap-1 rounded-[6px] border-s-[3px] px-1.5 py-1 text-xs leading-5 hover:brightness-95', TONE_CHIP[e.type.tone], cancelled && 'opacity-60')}
      title={`${e.title} · ${e.type.label}`}
    >
      {e.conflict ? <TriangleAlert className="size-3.5 shrink-0 text-warning" aria-label="هم‌پوشانی" /> : null}
      {showTime ? <span className="shrink-0 tabular text-muted">{timeText(e.startsAt)}</span> : null}
      <span className={cn('truncate', cancelled && 'line-through')}>{e.title}</span>
    </Link>
  );
}

function TaskChip({ kind, t }: { kind: CalendarKind; t: CalendarTaskItem }) {
  return (
    <Link href={taskHref(kind, t)} className="flex min-w-0 items-center gap-1 rounded-[6px] border border-dashed border-border px-1.5 py-1 text-xs leading-5 text-muted hover:bg-surface-2" title={`مهلت وظیفه: ${t.title} · ${t.company.name}`}>
      <ListChecks className="size-3.5 shrink-0" aria-hidden />
      <span className="truncate">{t.title}</span>
    </Link>
  );
}

function sortItems(items: Item[]): Item[] {
  return [...items].sort((a, b) => (a.kind === b.kind ? (a.kind === 'event' && b.kind === 'event' ? a.e.startsAt.localeCompare(b.e.startsAt) : 0) : a.kind === 'task' ? 1 : -1));
}

function MonthView({ kind, view, days, anchor, cal, onDay }: { kind: CalendarKind; view: CalendarView; days: Map<string, Item[]>; anchor: string; cal: CalendarSystem; onDay: (d: string) => void }) {
  const r = rangeFor('month', anchor, cal);
  const now = today();
  const [picked, setPicked] = useState(now >= r.first && now <= r.last ? now : r.first);
  const cells: string[] = [];
  for (let d = view.from; d <= view.to; d = addDays(d, 1)) cells.push(d);
  const pickedItems = sortItems(days.get(picked) ?? []);
  return (
    <>
      <div className="grid grid-cols-7 border-s border-t border-border" role="grid" aria-label={periodTitle('month', anchor, cal)}>
        {WEEKDAYS.map((w, i) => (
          <div key={w} role="columnheader" className="border-e border-b border-border bg-surface-2/50 py-2 text-center text-[13px] font-medium text-muted">
            <span className="hidden md:inline">{w}</span>
            <span className="md:hidden">{WEEKDAYS_SHORT[i]}</span>
          </div>
        ))}
        {cells.map((d) => {
          const items = sortItems(days.get(d) ?? []);
          const out = d < r.first || d > r.last;
          const isToday = d === now;
          const more = items.length - 3;
          return (
            <div key={d} role="gridcell" className={cn('relative min-h-14 min-w-0 border-e border-b border-border p-1 md:min-h-28 md:p-1.5', out && 'bg-surface-2/40')}>
              <button
                type="button"
                onClick={() => (window.matchMedia('(min-width: 768px)').matches ? onDay(d) : setPicked(d))}
                aria-label={`${dayTitle(d, cal, true)}${items.length ? `، ${n(items.length)} مورد` : ''}`}
                aria-pressed={picked === d}
                className={cn(
                  'grid size-8 place-items-center rounded-full text-sm tabular hover:bg-surface-2 md:size-7',
                  out ? 'text-muted' : 'text-text-strong',
                  isToday && 'bg-primary font-bold text-black hover:bg-primary',
                  picked === d && !isToday && 'max-md:ring-2 max-md:ring-primary',
                )}
              >
                {dayNumber(d, cal)}
              </button>
              <div className="mt-1 hidden space-y-1 md:block">
                {items.slice(0, 3).map((it, i) => (it.kind === 'event' ? <EventChip key={`${it.e.id}-${i}`} kind={kind} e={it.e} /> : <TaskChip key={it.t.id} kind={kind} t={it.t} />))}
                {more > 0 ? (
                  <button type="button" onClick={() => onDay(d)} className="px-1.5 text-xs font-medium text-link hover:underline">{n(more)} مورد دیگر</button>
                ) : null}
              </div>
              {items.length ? (
                <div className="mt-0.5 flex flex-wrap justify-center gap-0.5 md:hidden" aria-hidden>
                  {items.slice(0, 4).map((it, i) => <span key={i} className={cn('size-1.5 rounded-full', it.kind === 'event' ? TONE_DOT[it.e.type.tone] : 'bg-muted')} />)}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
      <div className="mt-4 md:hidden">
        <h3 className="text-[15px] font-semibold text-text-strong">{dayTitle(picked, cal, true)}</h3>
        {pickedItems.length ? <ul className="mt-2 space-y-2">{pickedItems.map((it, i) => <AgendaRow key={i} kind={kind} it={it} cal={cal} />)}</ul> : <p className="mt-1 text-sm text-muted">برای این روز رویداد یا مهلتی ثبت نشده است.</p>}
      </div>
      {!view.events.length && !view.tasks.length ? <p className="mt-3 text-center text-sm text-muted max-md:hidden">در این ماه رویداد یا مهلتی نیست.</p> : null}
    </>
  );
}

const HOUR_PX = 52;

/** Places overlapping events side by side within a day. */
function lanes(events: CalendarEventItem[]) {
  const sorted = [...events].sort((a, b) => a.startsAt.localeCompare(b.startsAt) || b.endsAt.localeCompare(a.endsAt));
  const out: { e: CalendarEventItem; lane: number; of: number }[] = [];
  let cluster: { e: CalendarEventItem; lane: number }[] = [];
  let clusterEnd = '';
  const flush = () => {
    const of = Math.max(1, ...cluster.map((c) => c.lane + 1));
    for (const c of cluster) out.push({ ...c, of });
    cluster = [];
  };
  for (const e of sorted) {
    if (cluster.length && e.startsAt >= clusterEnd) flush();
    const used = new Set(cluster.filter((c) => c.e.endsAt > e.startsAt).map((c) => c.lane));
    let lane = 0;
    while (used.has(lane)) lane += 1;
    cluster.push({ e, lane });
    if (e.endsAt > clusterEnd) clusterEnd = e.endsAt;
  }
  flush();
  return out;
}

function TimeView({ kind, view, days, mode, cal, onDay }: { kind: CalendarKind; view: CalendarView; days: Map<string, Item[]>; mode: 'week' | 'day'; cal: CalendarSystem; onDay: (d: string) => void }) {
  const cols: string[] = [];
  for (let d = view.from; d <= view.to; d = addDays(d, 1)) cols.push(d);
  const now = today();
  // Working hours by default, widened to fit the events on screen.
  const minutes = (iso: string, d: string) => {
    const p = partsOf(iso);
    if (p.ymd < d) return 0;
    if (p.ymd > d) return 24 * 60;
    const [h, m] = p.hm.split(':').map(Number) as [number, number];
    return h * 60 + m;
  };
  let first = 8;
  let last = 18;
  for (const d of cols) {
    for (const it of days.get(d) ?? []) {
      if (it.kind !== 'event') continue;
      first = Math.min(first, Math.floor(minutes(it.e.startsAt, d) / 60));
      last = Math.max(last, Math.ceil(minutes(it.e.endsAt, d) / 60));
    }
  }
  last = Math.min(24, Math.max(last, first + 1));
  const hours = Array.from({ length: last - first }, (_, i) => first + i);
  const hasTasks = cols.some((d) => (days.get(d) ?? []).some((it) => it.kind === 'task'));

  const grid = (
    <div className={cn('overflow-x-auto', mode === 'week' && 'max-md:hidden')}>
      <div className={cn('grid', mode === 'week' ? 'min-w-[720px] grid-cols-[56px_repeat(7,minmax(0,1fr))]' : 'grid-cols-[56px_minmax(0,1fr)]')}>
        <div />
        {cols.map((d) => (
          <button key={d} type="button" onClick={() => mode === 'week' && onDay(d)} disabled={mode === 'day'} className={cn('border-b border-border px-1 pb-2 text-center text-[13px]', d === now ? 'font-bold text-link' : 'text-muted', mode === 'week' && 'hover:text-text')}>
            {mode === 'week' ? <>{WEEKDAYS[(cols.indexOf(d)) % 7]}<span className="block text-base tabular text-text-strong">{dayNumber(d, cal)}</span></> : dayTitle(d, cal, true)}
          </button>
        ))}
        {hasTasks ? (
          <>
            <div className="border-b border-border py-1.5 pe-1 text-[11px] text-muted">وظایف</div>
            {cols.map((d) => (
              <div key={d} className="min-w-0 space-y-1 border-b border-s border-border p-1">
                {(() => {
                  const tasks = (days.get(d) ?? []).flatMap((it) => (it.kind === 'task' ? [it.t] : []));
                  return (
                    <>
                      {tasks.slice(0, 2).map((t) => <TaskChip key={t.id} kind={kind} t={t} />)}
                      {tasks.length > 2 ? (
                        mode === 'week' ? <button type="button" onClick={() => onDay(d)} className="px-1.5 text-xs font-medium text-link hover:underline">{n(tasks.length - 2)} وظیفه‌ی دیگر</button> : tasks.slice(2).map((t) => <TaskChip key={t.id} kind={kind} t={t} />)
                      ) : null}
                    </>
                  );
                })()}
              </div>
            ))}
          </>
        ) : null}
        <div className="relative">
          {hours.map((h) => (
            <div key={h} style={{ height: HOUR_PX }} className="pe-2 text-start text-[11px] tabular text-muted">
              <span className="relative -top-2">{toPersianDigits(`${String(h).padStart(2, '0')}:۰۰`)}</span>
            </div>
          ))}
        </div>
        {cols.map((d) => {
          const events = (days.get(d) ?? []).filter((it): it is { kind: 'event'; e: CalendarEventItem } => it.kind === 'event').map((it) => it.e);
          return (
            <div key={d} className={cn('relative border-s border-border', d === now && 'bg-primary-soft/30')} style={{ height: hours.length * HOUR_PX }}>
              {hours.map((h, i) => <div key={h} className="absolute inset-x-0 border-t border-border/70" style={{ top: i * HOUR_PX }} aria-hidden />)}
              {lanes(events).map(({ e, lane, of }) => {
                const top = ((minutes(e.startsAt, d) - first * 60) / 60) * HOUR_PX;
                const height = Math.max(26, ((minutes(e.endsAt, d) - minutes(e.startsAt, d)) / 60) * HOUR_PX - 2);
                return (
                  <Link
                    key={e.id}
                    href={eventHref(kind, e.id)}
                    className={cn('absolute overflow-hidden rounded-[8px] border-s-[3px] px-1.5 py-1 text-xs leading-5 shadow-sm hover:z-10 hover:brightness-95', TONE_CHIP[e.type.tone], e.status === 'cancelled' && 'opacity-60')}
                    style={{ top, height, insetInlineStart: `calc(${(lane / of) * 100}% + 2px)`, width: `calc(${100 / of}% - 4px)` }}
                    title={e.title}
                  >
                    <span className="flex items-center gap-1 font-medium">
                      {e.conflict ? <TriangleAlert className="size-3.5 shrink-0 text-warning" aria-label="هم‌پوشانی" /> : null}
                      <span className={cn('truncate', e.status === 'cancelled' && 'line-through')}>{e.title}</span>
                    </span>
                    <span className="block truncate tabular text-muted">{timeText(e.startsAt)} تا {timeText(e.endsAt)}</span>
                    {mode === 'day' && e.company ? <span className="block truncate text-muted">{e.company.name}</span> : null}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <>
      {grid}
      {mode === 'week' ? (
        // Seven narrow columns don't fit a phone: the week reads as a list of days there.
        <div className="space-y-4 md:hidden">
          {cols.map((d) => {
            const items = sortItems(days.get(d) ?? []);
            return (
              <section key={d} aria-label={dayTitle(d, cal, true)}>
                <h3 className={cn('text-[15px] font-semibold', d === now ? 'text-link' : 'text-text-strong')}>{dayTitle(d, cal)}</h3>
                {items.length ? <ul className="mt-2 space-y-2">{items.map((it, i) => <AgendaRow key={i} kind={kind} it={it} cal={cal} />)}</ul> : <p className="mt-0.5 text-sm text-muted">موردی نیست.</p>}
              </section>
            );
          })}
        </div>
      ) : null}
      {!view.events.length && !view.tasks.length ? <p className="mt-3 text-center text-sm text-muted">{mode === 'day' ? 'برای این روز رویداد یا مهلتی ثبت نشده است.' : 'در این هفته رویداد یا مهلتی نیست.'}</p> : null}
    </>
  );
}

function AgendaRow({ kind, it, cal }: { kind: CalendarKind; it: Item; cal: CalendarSystem }) {
  if (it.kind === 'task') {
    const t = it.t;
    return (
      <li>
        <Link href={taskHref(kind, t)} className="flex items-start gap-3 rounded-control border border-dashed border-border px-3.5 py-3 hover:bg-surface-2/60">
          <ListChecks className="mt-0.5 size-5 shrink-0 text-muted" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block font-medium text-text-strong">{t.title}</span>
            <span className="block text-[13px] text-muted">مهلت وظیفه · {t.company.name}</span>
          </span>
        </Link>
      </li>
    );
  }
  const e = it.e;
  return (
    <li>
      <Link href={eventHref(kind, e.id)} className={cn('flex items-start gap-3 rounded-control border border-border border-s-4 bg-surface px-3.5 py-3 hover:bg-surface-2/60', TONE_EDGE[e.type.tone])}>
        <span className="w-20 shrink-0 text-[13px] tabular text-muted">{timeText(e.startsAt)} تا {timeText(e.endsAt)}</span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className={cn('font-medium text-text-strong', e.status === 'cancelled' && 'line-through')}>{e.title}</span>
            {e.status !== 'scheduled' ? <Badge tone={e.status === 'cancelled' ? 'danger' : 'success'}>{EVENT_STATUS_LABELS[e.status]}</Badge> : null}
            {e.conflict ? <Badge tone="warning"><TriangleAlert className="size-3.5" aria-hidden /> هم‌پوشانی</Badge> : null}
            {e.rescheduled ? <Badge tone="neutral">زمان تغییر کرده</Badge> : null}
          </span>
          <span className="mt-0.5 block text-[13px] text-muted">{[e.type.label, e.company?.name, e.program?.name].filter(Boolean).join(' · ')}</span>
          {e.location || e.meetingUrl ? (
            <span className="mt-0.5 flex flex-wrap gap-x-3 text-[13px] text-muted">
              {e.location ? <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" aria-hidden />{e.location}</span> : null}
              {e.meetingUrl ? <span className="inline-flex items-center gap-1"><Video className="size-3.5" aria-hidden />جلسه‌ی آنلاین</span> : null}
            </span>
          ) : null}
        </span>
      </Link>
    </li>
  );
}

function AgendaView({ kind, view, days, cal }: { kind: CalendarKind; view: CalendarView; days: Map<string, Item[]>; cal: CalendarSystem }) {
  const list = [...days.keys()].sort();
  const now = today();
  if (!list.length) {
    return (
      <div className="flex flex-col items-center px-6 py-12 text-center">
        <span className="grid size-12 place-items-center rounded-[14px] bg-primary-soft text-link"><CalendarDays className="size-6" aria-hidden /></span>
        <div className="mt-4 font-semibold text-text-strong">در این بازه رویدادی نیست</div>
        <p className="mt-1 max-w-md text-sm leading-7 text-muted">بازه‌ی بعدی را ببینید یا فیلترها را تغییر دهید.</p>
      </div>
    );
  }
  return (
    <div className="space-y-5">
      {list.map((d) => (
        <section key={d} aria-label={dayTitle(d, cal, true)}>
          <h3 className={cn('text-[15px] font-semibold', d === now ? 'text-link' : 'text-text-strong')}>{dayTitle(d, cal, true)}{d === now ? ' · امروز' : ''}</h3>
          <ul className="mt-2 space-y-2">{sortItems(days.get(d) ?? []).map((it, i) => <AgendaRow key={i} kind={kind} it={it} cal={cal} />)}</ul>
        </section>
      ))}
      <p className="text-center text-[13px] text-muted">{`${n(view.events.length)} رویداد و ${n(view.tasks.length)} مهلت وظیفه در این بازه`}</p>
    </div>
  );
}
