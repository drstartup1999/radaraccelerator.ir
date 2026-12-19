import { TICKET_PRIORITY_LABELS, TICKET_STATUS_COMPANY_LABELS, TICKET_STATUS_LABELS, type TicketMessageView, type TicketPriority, type TicketStatus } from '@radar/contracts';
import { Badge, Card, cn } from '@radar/ui';
import { FileText, Headset, Lock, UserRound } from 'lucide-react';
import { formatBytes, formatJalaliDateTime } from '@/lib/format';

export const when = (iso: string) => formatJalaliDateTime(new Date(iso));

const STATUS_TONE: Record<TicketStatus, 'neutral' | 'primary' | 'warning' | 'success' | 'danger'> = {
  open: 'primary',
  in_progress: 'primary',
  waiting_user: 'warning',
  answered: 'success',
  closed: 'neutral',
};

export function TicketStatusBadge({ status, side }: { status: TicketStatus; side: 'company' | 'staff' }) {
  return <Badge dot tone={STATUS_TONE[status]} className="whitespace-nowrap">{(side === 'company' ? TICKET_STATUS_COMPANY_LABELS : TICKET_STATUS_LABELS)[status]}</Badge>;
}

export function PriorityBadge({ priority, quiet }: { priority: TicketPriority; quiet?: boolean }) {
  if (priority === 'normal' && quiet) return null;
  return <Badge tone={priority === 'urgent' ? 'danger' : priority === 'important' ? 'warning' : 'neutral'} className="whitespace-nowrap">{TICKET_PRIORITY_LABELS[priority]}</Badge>;
}

/**
 * The conversation of a ticket. `viewer` decides which side is "mine" (aligned to the start); internal notes
 * (staff only) get their own tinted card and a lock.
 */
export function TicketThread({ thread, viewer, fileHref }: { thread: TicketMessageView[]; viewer: 'company' | 'support'; fileHref: (fileId: string) => string }) {
  return (
    <ol className="space-y-4" aria-label="گفت‌وگوی تیکت">
      {thread.map((m) => {
        const mine = m.side === viewer;
        return (
          <li key={m.id} className={cn('flex', mine ? 'justify-start' : 'justify-end')}>
            <div
              className={cn(
                'w-full max-w-[min(100%,40rem)] rounded-[14px] px-4 py-3',
                m.internal ? 'border border-dashed border-warning/60 bg-warning-soft' : mine ? 'bg-primary-soft' : 'border border-border bg-surface-2',
              )}
            >
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
                {m.side === 'support' ? <Headset className="size-3.5" aria-hidden /> : <UserRound className="size-3.5" aria-hidden />}
                <span className="font-semibold text-text-strong">{m.author}</span>
                <span>{m.side === 'support' ? 'پشتیبانی رادار' : 'شرکت'}</span>
                {m.internal ? (
                  <span className="inline-flex items-center gap-1 font-medium text-warning"><Lock className="size-3.5" aria-hidden />یادداشت داخلی</span>
                ) : null}
                <span className="ms-auto">{when(m.at)}</span>
              </div>
              <p className="mt-2 whitespace-pre-line break-words text-[15px] leading-7 text-text">{m.body}</p>
              {m.files.length ? (
                <ul className="mt-3 flex flex-wrap gap-2" aria-label="پیوست‌ها">
                  {m.files.map((f) => (
                    <li key={f.id}>
                      <a href={fileHref(f.id)} className="inline-flex max-w-72 items-center gap-2 rounded-control border border-border bg-surface px-3 py-2 text-[13.5px] hover:border-border-strong">
                        <FileText className="size-4 shrink-0 text-muted" aria-hidden />
                        <span dir="auto" className="truncate text-link">{f.name}</span>
                        <span className="shrink-0 tabular text-muted">{formatBytes(f.size)}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Label–value rows of a ticket's facts. */
export function Facts({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <Card className="p-5">
      <dl className="space-y-3 text-[14px]">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-start justify-between gap-3">
            <dt className="shrink-0 text-muted">{k}</dt>
            <dd className="min-w-0 text-end font-medium text-text-strong">{v}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
