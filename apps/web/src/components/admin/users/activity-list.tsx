import { ACTIVITY_LABELS, ROLE_LABELS, USER_STATUS_LABELS, type ActivityEntry, type Role, type UserStatus } from '@radar/contracts';
import { History } from 'lucide-react';
import { formatJalaliDateTime } from '@/lib/format';

/** One readable line of detail for the changes that carry before/after data. */
function detail(e: ActivityEntry): string | null {
  const d = (e.data ?? {}) as { before?: unknown; after?: unknown; roles?: Role[] };
  const roles = (v: unknown) => (Array.isArray(v) && v.length ? (v as Role[]).map((r) => ROLE_LABELS[r] ?? r).join('، ') : 'هیچ');
  const names = (v: unknown) => (Array.isArray(v) && v.length ? (v as string[]).join('، ') : 'هیچ');
  switch (e.action) {
    case 'user.status_changed':
      return `${USER_STATUS_LABELS[d.before as UserStatus] ?? d.before} ← ${USER_STATUS_LABELS[d.after as UserStatus] ?? d.after}`;
    case 'user.roles_changed':
      return `${roles(d.before)} ← ${roles(d.after)}`;
    case 'user.profiles_changed':
      return `${names(d.before)} ← ${names(d.after)}`;
    case 'user.created':
      return d.roles ? `نقش‌ها: ${roles(d.roles)}` : null;
    default:
      return null;
  }
}

export function ActivityList({ items, userName }: { items: ActivityEntry[]; userName: string }) {
  if (!items.length) {
    return (
      <div className="flex flex-col items-center py-8 text-center text-sm text-muted">
        <History className="mb-2 size-6" aria-hidden strokeWidth={1.5} />
        هنوز رویدادی ثبت نشده است.
      </div>
    );
  }
  return (
    <ol className="relative space-y-4 ps-5 before:absolute before:inset-y-1 before:start-[5px] before:w-px before:bg-border">
      {items.map((e) => {
        const by = e.actor && e.onThisUser ? e.actor.fullName : null;
        const extra = detail(e);
        return (
          <li key={e.id} className="relative">
            <span className="absolute -start-5 top-1.5 size-[11px] rounded-full border-2 border-surface bg-primary" aria-hidden />
            <div className="text-[14px] font-medium text-text-strong">{ACTIVITY_LABELS[e.action] ?? e.action}</div>
            {extra ? <div className="text-[13px] text-text">{extra}</div> : null}
            <div className="text-xs text-muted">
              <time dateTime={e.at}>{formatJalaliDateTime(new Date(e.at))}</time>
              {by ? <> · توسط {by}</> : e.actor && e.actor.fullName !== userName ? <> · توسط {e.actor.fullName}</> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
