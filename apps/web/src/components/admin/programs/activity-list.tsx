import { PROGRAM_ACTIVITY_LABELS, PROGRAM_STATUS_LABELS, type ProgramActivity, type ProgramStatus } from '@radar/contracts';
import { formatJalaliDateTime } from '@/lib/format';

const detail = (a: ProgramActivity) => {
  if (a.action === 'program.status_changed') {
    const d = a.data as { before?: ProgramStatus; after?: ProgramStatus } | null;
    if (d?.before && d.after) return `از «${PROGRAM_STATUS_LABELS[d.before]}» به «${PROGRAM_STATUS_LABELS[d.after]}»`;
  }
  return null;
};

export function ProgramActivityList({ items }: { items: ProgramActivity[] }) {
  if (!items.length) return <p className="text-sm text-muted">هنوز رویدادی ثبت نشده است.</p>;
  return (
    <ol className="relative space-y-4 border-s border-border ps-5">
      {items.map((a) => (
        <li key={a.id} className="relative">
          <span className="absolute -start-[25px] top-1.5 size-2 rounded-full bg-primary ring-4 ring-surface" aria-hidden />
          <div className="text-sm font-medium text-text-strong">{PROGRAM_ACTIVITY_LABELS[a.action] ?? a.action}</div>
          {detail(a) ? <div className="text-[13px] text-text">{detail(a)}</div> : null}
          <div className="text-xs text-muted">
            {a.actor ? `${a.actor.fullName} · ` : ''}
            {formatJalaliDateTime(new Date(a.at))}
          </div>
        </li>
      ))}
    </ol>
  );
}
