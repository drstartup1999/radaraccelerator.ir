import { type AuditPage, type AuditRow } from '@radar/contracts';
import { Alert, buttonVariants, Card, cn, StatePanel } from '@radar/ui';
import { History, SearchX, ShieldCheck, UserRound } from 'lucide-react';
import Link from 'next/link';
import { BackLink } from '@/components/admin/users/bits';
import { Failed } from '@/components/finance/bits';
import { requireModule } from '@/components/workspace/workspace-route';
import { formatJalaliDateTime, formatNumber } from '@/lib/format';
import { getActivity } from '@/lib/server-api';
import { ActivityFilters } from './activity-filters';
import { activityHref, REPORTS_BASE } from './paths';

/** Admin › Reports & System › Activity history (Admin §10.2; 7.3a, P-62). */

const UUID = /^[0-9a-f-]{36}$/i;
const YMD = /^\d{4}-\d{2}-\d{2}$/;
type Search = { q?: string; group?: string; actor?: string; entity?: string; from?: string; to?: string; page?: string };

export async function ActivityPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { me } = await requireModule('admin', 'admin.reports');
  const sp = await searchParams;
  const q = {
    q: sp.q?.slice(0, 120) || undefined,
    group: sp.group && /^[a-z_]{1,40}$/.test(sp.group) ? sp.group : undefined,
    actor: sp.actor && UUID.test(sp.actor) ? sp.actor : undefined,
    entity: sp.entity?.slice(0, 80) || undefined,
    from: sp.from && YMD.test(sp.from) ? sp.from : undefined,
    to: sp.to && YMD.test(sp.to) ? sp.to : undefined,
    page: Math.min(5000, Math.max(1, Number.parseInt(sp.page ?? '1', 10) || 1)),
  };
  const allowed = me.adminPermissions.includes('system.manage');
  const data = allowed ? await getActivity(q).catch(() => null) : null;
  return (
    <div className="space-y-6">
      <BackLink href={REPORTS_BASE}>گزارش‌ها و مدیریت سیستم</BackLink>
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-[28px]">تاریخچه‌ی فعالیت</h1>
        <p className="mt-1 max-w-3xl text-muted">چه کسی، چه زمانی، روی چه رکوردی چه کاری کرد؛ با مقدار قبلی و تازه وقتی ثبت شده باشد. این سوابق قابل ویرایش یا حذف نیستند.</p>
      </div>
      {!allowed ? (
        <Card className="p-0">
          <StatePanel className="py-14" icon={<ShieldCheck aria-hidden />} title="دسترسی به تاریخچه‌ی فعالیت ندارید" description="دیدن این بخش مجوز «مدیریت سیستم» می‌خواهد، چون سوابق مقدارهای قبلی و تازه‌ی تغییرها را نگه می‌دارند." />
        </Card>
      ) : !data ? (
        <Failed what="تاریخچه‌ی فعالیت" />
      ) : (
        <>
          {data.actor ? (
            <Alert tone="info" icon={<UserRound aria-hidden />} title={`فعالیت‌های ${data.actor.name}`} action={<Link href={activityHref({ ...q, actor: undefined, page: undefined })} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>همه‌ی افراد</Link>}>
              فقط کارهایی که این شخص انجام داده است.
            </Alert>
          ) : null}
          {q.entity ? (
            <Alert tone="info" title="سابقه‌ی یک رکورد" action={<Link href={activityHref({ ...q, entity: undefined, page: undefined })} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>همه‌ی رکوردها</Link>}>
              <span dir="ltr" className="font-mono text-[13px]">{q.entity}</span>
            </Alert>
          ) : null}
          <Card className="min-w-0 overflow-hidden p-0">
            <ActivityFilters groups={data.groups} />
            <div className="border-t border-border">
              <List data={data} q={q} />
            </div>
          </Card>
        </>
      )}
    </div>
  );
}

function List({ data, q }: { data: AuditPage; q: Record<string, string | number | undefined> }) {
  if (!data.items.length) {
    const filtered = !!(q.q || q.group || q.actor || q.entity || q.from || q.to);
    return filtered ? (
      <StatePanel className="py-14" icon={<SearchX aria-hidden />} title="رکوردی با این مشخصات نیست" description="جست‌وجو، بخش یا بازه را تغییر دهید." action={<Link href={activityHref({})} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>پاک کردن فیلترها</Link>} />
    ) : (
      <StatePanel className="py-14" icon={<History aria-hidden />} title="هنوز فعالیتی ثبت نشده است" description="هر تغییر مهم در سامانه این‌جا ثبت می‌شود." />
    );
  }
  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));
  const cls = cn(buttonVariants({ variant: 'secondary' }), 'min-w-20');
  return (
    <>
      <ol className="divide-y divide-border" aria-label="سوابق فعالیت">
        {data.items.map((r) => <Entry key={r.id} r={r} q={q} />)}
      </ol>
      <nav aria-label="صفحه‌بندی" className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-3 py-3 text-sm text-muted">
        <span>{formatNumber((data.page - 1) * data.pageSize + 1)} تا {formatNumber(Math.min(data.total, data.page * data.pageSize))} از {formatNumber(data.total)}</span>
        <div className="flex gap-2">
          {data.page > 1 ? <Link href={activityHref({ ...q, page: data.page - 1 })} className={cls}>قبلی</Link> : <span aria-disabled className={cn(cls, 'pointer-events-none opacity-50')}>قبلی</span>}
          {data.page < pages ? <Link href={activityHref({ ...q, page: data.page + 1 })} className={cls}>بعدی</Link> : <span aria-disabled className={cn(cls, 'pointer-events-none opacity-50')}>بعدی</span>}
        </div>
      </nav>
    </>
  );
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const show = (v: unknown) => (v === null || v === undefined ? '—' : typeof v === 'string' ? v : JSON.stringify(v));

/** Before/after rows when the entry has them: only the fields that changed. */
function Changes({ before, after }: { before: Obj; after: Obj }) {
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]));
  if (!keys.length) return <p className="text-[13px] text-muted">مقدارها تغییری نکرده‌اند.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[480px] text-[13px]">
        <thead>
          <tr className="text-muted">
            <th className="py-1.5 pe-3 text-start font-medium">فیلد</th>
            <th className="py-1.5 pe-3 text-start font-medium">قبل</th>
            <th className="py-1.5 text-start font-medium">بعد</th>
          </tr>
        </thead>
        <tbody>
          {keys.map((k) => (
            <tr key={k} className="border-t border-border align-top">
              <td dir="ltr" className="py-1.5 pe-3 text-start font-mono text-muted">{k}</td>
              <td dir="auto" className="max-w-[260px] break-words py-1.5 pe-3 text-danger line-through decoration-danger/40">{show(before[k])}</td>
              <td dir="auto" className="max-w-[260px] break-words py-1.5 text-success">{show(after[k])}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Entry({ r, q }: { r: AuditRow; q: Record<string, string | number | undefined> }) {
  const data = isObj(r.data) ? r.data : null;
  const diff = data && isObj(data.before) && isObj(data.after) ? { before: data.before, after: data.after } : null;
  const rest = data ? Object.fromEntries(Object.entries(data).filter(([k]) => !diff || (k !== 'before' && k !== 'after'))) : null;
  return (
    <li className="px-4 py-3.5">
      <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[12.5px] text-muted">{r.groupLabel}</span>
            <code dir="ltr" className="text-[13.5px] font-semibold text-text-strong">{r.action}</code>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
            {r.actor ? (
              <Link href={activityHref({ ...q, actor: r.actor.id, page: undefined })} className="text-link hover:underline">{r.actor.name}</Link>
            ) : (
              <span>سامانه</span>
            )}
            {r.entityId ? (
              <>
                <span>·</span>
                <Link href={activityHref({ ...q, entity: r.entityId, page: undefined })} className="hover:underline" title="همه‌ی سوابق این رکورد">
                  {r.entityType ?? 'رکورد'} <span dir="ltr" className="font-mono">{r.entityId.slice(0, 8)}</span>
                </Link>
              </>
            ) : r.entityType ? (
              <span>· {r.entityType}</span>
            ) : null}
            {r.ip ? <span dir="ltr" className="font-mono">· {r.ip}</span> : null}
          </div>
        </div>
        <time dateTime={r.at} className="shrink-0 text-[13px] text-muted">{formatJalaliDateTime(new Date(r.at))}</time>
      </div>
      {data && Object.keys(data).length ? (
        <details className="mt-2 rounded-[10px] border border-border bg-surface-2/40">
          <summary className="flex min-h-10 cursor-pointer items-center px-3 text-[13px] text-link">{diff ? 'تغییرها و جزئیات' : 'جزئیات'}</summary>
          <div className="space-y-3 border-t border-border p-3">
            {diff ? <Changes before={diff.before} after={diff.after} /> : null}
            {rest && Object.keys(rest).length ? <pre dir="ltr" className="max-h-64 overflow-auto whitespace-pre-wrap break-words text-start font-mono text-[12.5px] text-text">{JSON.stringify(rest, null, 2)}</pre> : null}
          </div>
        </details>
      ) : null}
    </li>
  );
}
