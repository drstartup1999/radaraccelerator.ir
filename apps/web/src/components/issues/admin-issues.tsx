import {
  CORRECTIVE_OWNER_LABELS,
  CORRECTIVE_STATUS_LABELS,
  ISSUE_KIND_LABELS,
  ISSUE_KINDS,
  ISSUE_SEVERITIES,
  ISSUE_SEVERITY_LABELS,
  type AdminIssueRow,
  type AdminIssuesView,
  type IssueSeverity,
} from '@radar/contracts';
import { Badge, buttonVariants, Card, cn, Input, Select, StatePanel } from '@radar/ui';
import { CalendarClock, CircleCheck, Search, SearchX, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { AdminCompaniesTabs } from '@/components/partners/bits';
import { requireModule } from '@/components/workspace/workspace-route';
import { formatJalaliDate, formatNumber } from '@/lib/format';
import { getAdminIssues } from '@/lib/server-api';

/** Admin › Companies & CRM › Issues and risks (7.3d2, P-66): read-only; the program's coaches manage them. */

const BASE = '/admin/companies/issues';
const UUID = /^[0-9a-f-]{36}$/i;
const SEVERITY_TONE: Record<IssueSeverity, 'danger' | 'warning' | 'neutral'> = { high: 'danger', medium: 'warning', low: 'neutral' };
const day = (iso: string) => formatJalaliDate(new Date(iso), { dateStyle: 'medium' });
const ymdDay = (ymd: string) => formatJalaliDate(new Date(`${ymd}T12:00:00+03:30`), { dateStyle: 'medium' });

export type AdminIssueSearch = { status?: string; severity?: string; kind?: string; program?: string; overdue?: string; q?: string; page?: string };

function clean(sp: AdminIssueSearch): URLSearchParams {
  const q = new URLSearchParams();
  if (sp.status === 'resolved' || sp.status === 'all') q.set('status', sp.status);
  if (sp.severity && (ISSUE_SEVERITIES as readonly string[]).includes(sp.severity)) q.set('severity', sp.severity);
  if (sp.kind && (ISSUE_KINDS as readonly string[]).includes(sp.kind)) q.set('kind', sp.kind);
  if (sp.program && UUID.test(sp.program)) q.set('program', sp.program);
  if (sp.overdue === '1') q.set('overdue', '1');
  if (sp.q?.trim()) q.set('q', sp.q.trim().slice(0, 80));
  const page = Math.max(1, Number.parseInt(sp.page ?? '1', 10) || 1);
  if (page > 1) q.set('page', String(page));
  return q;
}

function Tile({ label, value, href, active, tone }: { label: string; value: number; href: string; active: boolean; tone?: 'danger' }) {
  return (
    <Link href={href} aria-current={active ? 'true' : undefined} className={cn('block rounded-card border bg-surface p-4 transition-colors hover:border-primary', active ? 'border-primary ring-1 ring-primary' : 'border-border')}>
      <div className="text-sm text-muted">{label}</div>
      <div className={cn('mt-1 text-2xl font-bold tabular-nums', tone === 'danger' && value ? 'text-danger' : 'text-text-strong')}>{formatNumber(value)}</div>
    </Link>
  );
}

function IssueItem({ i }: { i: AdminIssueRow }) {
  const open = i.status === 'open';
  const openActions = i.actions.filter((a) => a.status === 'open').length;
  const overdue = i.actions.filter((a) => a.overdue).length;
  return (
    <Card role="article" aria-labelledby={`ai-${i.id}`} className="min-w-0 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={SEVERITY_TONE[i.severity]} dot>شدت {ISSUE_SEVERITY_LABELS[i.severity]}</Badge>
          <Badge tone="neutral">{ISSUE_KIND_LABELS[i.kind]}</Badge>
          {open ? <Badge tone="primary">باز</Badge> : <Badge tone="success" dot>حل شد</Badge>}
          {overdue ? <Badge tone="danger">{`${formatNumber(overdue)} اقدام عقب‌افتاده`}</Badge> : null}
        </div>
        <Link href={`/admin/companies/${i.company.id}`} className="text-sm font-medium text-link hover:underline">{i.company.name}</Link>
      </div>
      <h3 id={`ai-${i.id}`} className="mt-2 break-words text-[17px] font-semibold text-text-strong">{i.title}</h3>
      <p className="mt-0.5 text-[13px] text-muted">{[i.program.title, i.createdBy ? `ثبت ${i.createdBy.fullName}` : null, day(i.createdAt)].filter(Boolean).join('، ')}</p>
      {i.description ? <p className="mt-2 whitespace-pre-line break-words leading-7">{i.description}</p> : null}
      {!open && i.resolution ? (
        <div className="mt-3 rounded-control bg-success-soft px-3.5 py-2.5 text-[14px] leading-7">
          <span className="font-semibold text-text-strong">نتیجه: </span>{i.resolution}
          <div className="text-[12.5px] text-muted">{[i.resolvedBy?.fullName, i.resolvedAt ? day(i.resolvedAt) : null].filter(Boolean).join('، ')}</div>
        </div>
      ) : null}
      {i.actions.length ? (
        <details className="mt-3 border-t border-border pt-2" open={open && overdue > 0}>
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-text-strong">
            اقدام‌های اصلاحی <span className="ms-1 font-normal text-muted">({formatNumber(openActions)} باز از {formatNumber(i.actions.length)})</span>
          </summary>
          <ul className="divide-y divide-border">
            {i.actions.map((a) => (
              <li key={a.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-2.5 text-sm">
                <div className="min-w-0">
                  <div className={cn('break-words', a.status === 'cancelled' && 'text-muted line-through')}>{a.title}</div>
                  <div className="text-[12.5px] text-muted">{[CORRECTIVE_OWNER_LABELS[a.owner], a.ownerUser?.fullName].filter(Boolean).join(': ')}</div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {a.dueOn ? <span className={cn('inline-flex items-center gap-1 text-[13px]', a.overdue ? 'font-medium text-danger' : 'text-muted')}><CalendarClock className="size-3.5" aria-hidden />{ymdDay(a.dueOn)}{a.overdue ? <span className="sr-only">(عقب‌افتاده)</span> : null}</span> : null}
                  <Badge tone={a.status === 'done' ? 'success' : a.status === 'cancelled' ? 'neutral' : 'primary'}>{CORRECTIVE_STATUS_LABELS[a.status]}</Badge>
                </div>
              </li>
            ))}
          </ul>
        </details>
      ) : <p className="mt-3 border-t border-border pt-3 text-[13.5px] text-muted">اقدام اصلاحی تعریف نشده است.</p>}
    </Card>
  );
}

function Pager({ data, query }: { data: AdminIssuesView; query: URLSearchParams }) {
  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));
  if (pages <= 1) return null;
  const href = (p: number) => {
    const sp = new URLSearchParams(query);
    if (p > 1) sp.set('page', String(p));
    else sp.delete('page');
    return sp.size ? `${BASE}?${sp}` : BASE;
  };
  const link = (to: number | null, label: string) => {
    const cls = cn(buttonVariants({ variant: 'secondary' }), 'min-w-20');
    return to ? <Link href={href(to)} className={cls}>{label}</Link> : <span aria-disabled className={cn(cls, 'pointer-events-none opacity-50')}>{label}</span>;
  };
  return (
    <nav aria-label="صفحه‌بندی" className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
      <span>{`صفحه‌ی ${formatNumber(data.page)} از ${formatNumber(pages)}`}</span>
      <div className="flex gap-2">{link(data.page > 1 ? data.page - 1 : null, 'قبلی')}{link(data.page < pages ? data.page + 1 : null, 'بعدی')}</div>
    </nav>
  );
}

export async function AdminIssuesPage({ search }: { search: AdminIssueSearch }) {
  await requireModule('admin', 'admin.companies');
  const query = clean(search);
  const data = await getAdminIssues(query).catch(() => null);
  const only = (k: string, v: string) => query.get(k) === v && [...query.keys()].filter((x) => x !== 'page').length === 1;
  const filtered = [...query.keys()].some((k) => k !== 'page');
  return (
    <div className="space-y-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-[28px]">مشکلات و ریسک‌ها</h1>
        <p className="mt-1 max-w-3xl text-muted">مشکلات، ریسک‌ها و اقدام‌های اصلاحی که کوچ‌ها برای شرکت‌های در حال اجرای برنامه ثبت کرده‌اند. این نما فقط‌خواندنی است و پیگیری با کوچ برنامه است؛ شرکت‌ها آن را نمی‌بینند.</p>
      </div>
      <AdminCompaniesTabs active="issues" />
      {!data ? (
        <Card role="alert" className="px-6 py-14 text-center">
          <div className="font-semibold text-text-strong">فهرست مشکلات بارگذاری نشد</div>
          <p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tile label="مشکلات باز" value={data.counts.open} href={BASE} active={!filtered} />
            <Tile label="باز با شدت زیاد" value={data.counts.high} href={`${BASE}?severity=high`} active={only('severity', 'high')} tone="danger" />
            <Tile label="اقدام‌های عقب‌افتاده" value={data.counts.overdueActions} href={`${BASE}?overdue=1`} active={only('overdue', '1')} tone="danger" />
            <Tile label="حل‌شده در ۳۰ روز" value={data.counts.resolved30} href={`${BASE}?status=resolved`} active={only('status', 'resolved')} />
          </div>
          <Card className="p-4">
            <form role="search" aria-label="جست‌وجوی مشکلات" className="grid gap-3 md:grid-cols-2 xl:grid-cols-[1fr_160px_150px_160px_200px_auto]">
              <label className="sr-only" htmlFor="ai-q">عنوان یا نام شرکت</label>
              <Input id="ai-q" name="q" defaultValue={query.get('q') ?? ''} placeholder="جست‌وجوی عنوان یا نام شرکت" />
              <label className="sr-only" htmlFor="ai-status">وضعیت</label>
              <Select id="ai-status" name="status" defaultValue={query.get('status') ?? ''}>
                <option value="">باز</option>
                <option value="resolved">حل‌شده</option>
                <option value="all">همه</option>
              </Select>
              <label className="sr-only" htmlFor="ai-sev">شدت</label>
              <Select id="ai-sev" name="severity" defaultValue={query.get('severity') ?? ''}>
                <option value="">همه‌ی شدت‌ها</option>
                {ISSUE_SEVERITIES.map((s) => <option key={s} value={s}>{`شدت ${ISSUE_SEVERITY_LABELS[s]}`}</option>)}
              </Select>
              <label className="sr-only" htmlFor="ai-kind">نوع</label>
              <Select id="ai-kind" name="kind" defaultValue={query.get('kind') ?? ''}>
                <option value="">همه‌ی انواع</option>
                {ISSUE_KINDS.map((k) => <option key={k} value={k}>{ISSUE_KIND_LABELS[k]}</option>)}
              </Select>
              <label className="sr-only" htmlFor="ai-program">برنامه</label>
              <Select id="ai-program" name="program" defaultValue={query.get('program') ?? ''}>
                <option value="">همه‌ی برنامه‌ها</option>
                {data.programs.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </Select>
              {query.get('overdue') ? <input type="hidden" name="overdue" value="1" /> : null}
              <div className="flex gap-2">
                <button type="submit" className={buttonVariants()}><Search aria-hidden /> جست‌وجو</button>
                {filtered ? <Link href={BASE} className={buttonVariants({ variant: 'ghost' })}>پاک کردن</Link> : null}
              </div>
            </form>
          </Card>
          {data.rows.length ? (
            <>
              <p className="text-sm text-muted">{`${formatNumber(data.total)} مورد`}</p>
              <ul className="grid grid-cols-1 gap-4 xl:grid-cols-2">{data.rows.map((i) => <li key={i.id} className="min-w-0"><IssueItem i={i} /></li>)}</ul>
              <Pager data={data} query={query} />
            </>
          ) : (
            <Card>
              {filtered ? (
                <StatePanel icon={<SearchX aria-hidden />} title="موردی با این فیلترها پیدا نشد" description="فیلترها را تغییر دهید یا پاک کنید." action={<Link href={BASE} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>همه‌ی مشکلات باز</Link>} />
              ) : (
                <StatePanel icon={data.counts.resolved30 ? <CircleCheck aria-hidden /> : <ShieldCheck aria-hidden />} title="مشکل بازی ثبت نشده است" description="کوچ‌ها مشکلات و ریسک‌های هر شرکت را در «پایش و پیشرفت» ثبت می‌کنند و این‌جا دیده می‌شوند." />
              )}
            </Card>
          )}
        </>
      )}
    </div>
  );
}
