import { IMPORT_ROW_STATUS_LABELS, IMPORT_STATUS_LABELS, type DataCenterView, type ImportJobRow, type ImportJobView, type ImportRowResult, type ImportTargetView } from '@radar/contracts';
import { Alert, Badge, buttonVariants, Card, ChevronSteps, cn, StatePanel, StatTile, Table, TBody, TD, TH, THead, TR } from '@radar/ui';
import { ArrowDownToLine, CheckCircle2, ChevronLeft, FileBarChart, FileDown, History, Lock, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BackLink } from '@/components/admin/users/bits';
import { Failed } from '@/components/finance/bits';
import { requireModule } from '@/components/workspace/workspace-route';
import { formatJalaliDateTime, formatNumber } from '@/lib/format';
import { ApiError, getDataCenter, getImportJob } from '@/lib/server-api';
import { CancelImport, ImportCommit, ImportMapping, ImportUpload } from './import-forms';
import { BUILDER, DATA, importHref, importProblemsHref, importTemplateHref, REPORTS_BASE } from './paths';

/** Admin › Reports & System › Import and export (Admin §10.3; 7.3c, P-64). */

const STATUS_TONE = { mapping: 'warning', preview: 'primary', done: 'success', cancelled: 'neutral' } as const;
const ROW_TONE = { ok: 'success', warning: 'warning', duplicate: 'neutral', error: 'danger' } as const;

export async function DataCenterPage() {
  const { me } = await requireModule('admin', 'admin.reports');
  const p = me.adminPermissions;
  const allowed = p.includes('system.manage') || (p.includes('reports.view') && p.includes('reports.export'));
  const header = (
    <>
      <BackLink href={REPORTS_BASE}>گزارش‌ها و مدیریت سیستم</BackLink>
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-[28px]">ورود و خروج داده</h1>
        <p className="mt-1 max-w-3xl text-muted">داده را گروهی از فایل CSV یا اکسل وارد کنید، یا از هر بخش خروجی اکسل و CSV بگیرید. هر ورود و خروج در تاریخچه‌ی فعالیت ثبت می‌شود.</p>
      </div>
    </>
  );
  if (!allowed) {
    return (
      <div className="space-y-6">
        {header}
        <Card className="p-0">
          <StatePanel className="py-14" icon={<ShieldCheck aria-hidden />} title="دسترسی به ورود و خروج داده ندارید" description="ورود داده مجوز «مدیریت سیستم» و خروجی گرفتن مجوز «گزارش‌ها و تحلیل — خروجی گرفتن» می‌خواهد." />
        </Card>
      </div>
    );
  }
  const data = await getDataCenter().catch(() => null);
  return (
    <div className="space-y-6">
      {header}
      {!data ? <Failed what="ورود و خروج داده" /> : <Center data={data} canImport={p.includes('system.manage')} />}
    </div>
  );
}

function Center({ data, canImport }: { data: DataCenterView; canImport: boolean }) {
  return (
    <>
      <section aria-labelledby="import-title" className="space-y-3">
        <div>
          <h2 id="import-title" className="text-lg font-semibold text-text-strong">ورود داده</h2>
          <p className="mt-0.5 text-[14px] text-muted">فایل نمونه را بگیرید، پر کنید و بارگذاری کنید. ستون‌ها را در مرحله‌ی بعد به فیلدها نسبت می‌دهید.</p>
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          {data.targets.map((t) => <TargetCard key={t.key} t={t} />)}
        </div>
      </section>

      {canImport ? (
        <section aria-labelledby="history-title" className="space-y-3">
          <h2 id="history-title" className="text-lg font-semibold text-text-strong">ورودهای اخیر</h2>
          <Card className="min-w-0 overflow-hidden p-0">
            {data.jobs.length ? <JobList jobs={data.jobs} /> : <StatePanel className="py-12" icon={<History aria-hidden />} title="هنوز داده‌ای وارد نشده است" description="هر ورود با فایل، نگاشت، نتیجه‌ی هر ردیف و کسی که آن را انجام داده این‌جا می‌ماند." />}
          </Card>
        </section>
      ) : null}

      <section aria-labelledby="export-title" className="space-y-3">
        <h2 id="export-title" className="text-lg font-semibold text-text-strong">خروجی گرفتن</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <ExportCard href={data.canExport ? BUILDER : null} title="گزارش‌ساز" text="از شرکت‌ها، پذیرش، وظایف، آموزش، جلسه‌ها، منتورینگ، سفارش‌ها و تیکت‌ها با ستون‌ها و فیلترهای دلخواه خروجی اکسل یا CSV بگیرید." locked={data.canExport ? null : 'مجوز «گزارش‌ها و تحلیل — خروجی گرفتن» لازم است.'} />
          <ExportCard href="/admin/finance/reports" title="گزارش‌های مالی" text="سفارش‌ها، تراکنش‌ها و استردادها به CSV؛ فاکتورها و پیش‌فاکتورها قابل چاپ و ذخیره به PDF هستند." locked={null} note="مجوز «خروجی گرفتن از سوابق مالی» لازم است." />
        </div>
      </section>
    </>
  );
}

function TargetCard({ t }: { t: ImportTargetView }) {
  return (
    <Card role="group" aria-label={t.label} className={cn('flex h-full flex-col p-5', t.locked && 'bg-surface-2/50')}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-semibold text-text-strong">{t.label}</h3>
        {t.locked ? <Lock aria-label="بسته" className="size-4 shrink-0 text-muted" /> : null}
      </div>
      <p className="mt-1 text-[14px] leading-7 text-muted">{t.locked ?? t.description}</p>
      <p className="mt-3 text-[13.5px] leading-7">
        <span className="text-muted">ستون‌ها: </span>
        {t.fields.map((f, i) => (
          <span key={f.key}>
            {i ? '، ' : ''}
            {f.label}
            {f.required ? <span className="text-danger" aria-label="الزامی">*</span> : null}
          </span>
        ))}
      </p>
      {t.locked ? null : (
        <div className="mt-auto flex flex-wrap gap-2 pt-4">
          <ImportUpload target={t} />
          <a href={importTemplateHref(t.key)} download className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
            <ArrowDownToLine aria-hidden className="size-4" />
            فایل نمونه
          </a>
        </div>
      )}
    </Card>
  );
}

function ExportCard({ href, title, text, locked, note }: { href: string | null; title: string; text: string; locked: string | null; note?: string }) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className={cn('grid size-10 place-items-center rounded-[12px]', href ? 'bg-primary-soft text-link' : 'bg-surface-2 text-muted')}>
          <FileBarChart aria-hidden className="size-5" />
        </span>
        {href ? <ChevronLeft aria-hidden className="mt-3 size-4 text-muted transition-transform group-hover:-translate-x-0.5" /> : <Lock aria-label="بسته" className="mt-3 size-4 text-muted" />}
      </div>
      <h3 className="mt-3 font-semibold text-text-strong">{title}</h3>
      <p className="mt-1 text-[14px] leading-7 text-muted">{locked ?? text}</p>
      {note && !locked ? <p className="mt-1 text-[13px] text-muted">{note}</p> : null}
    </>
  );
  return href ? (
    <Link href={href} className="group block rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
      <Card className="h-full p-5 transition-colors group-hover:border-border-strong">{body}</Card>
    </Link>
  ) : (
    <Card className="h-full bg-surface-2/50 p-5" aria-disabled>{body}</Card>
  );
}

function JobList({ jobs }: { jobs: ImportJobRow[] }) {
  return (
    <ul className="divide-y divide-border">
      {jobs.map((j) => (
        <li key={j.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Link href={importHref(j.id)} className="font-semibold text-link underline-offset-4 hover:underline">{j.targetLabel}</Link>
              <Badge tone={STATUS_TONE[j.status]}>{IMPORT_STATUS_LABELS[j.status]}</Badge>
            </div>
            <p className="mt-0.5 text-[13.5px] text-muted">
              <span dir="auto">{j.fileName}</span> · {j.actor.name} · {formatJalaliDateTime(new Date(j.createdAt))}
            </p>
          </div>
          <div className="text-[13.5px] text-muted">
            {j.status === 'done' ? `${formatNumber(j.counts.created)} ثبت از ${formatNumber(j.counts.total)} ردیف` : `${formatNumber(j.counts.total)} ردیف`}
          </div>
        </li>
      ))}
    </ul>
  );
}

// ─── One import ────────────────────────────────────────────────────────────────

const STEPS = ['بارگذاری فایل', 'نگاشت ستون‌ها', 'پیش‌نمایش', 'نتیجه'];

export async function ImportJobPage({ id }: { id: string }) {
  const { me } = await requireModule('admin', 'admin.reports');
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const back = <BackLink href={DATA}>ورود و خروج داده</BackLink>;
  if (!me.adminPermissions.includes('system.manage')) {
    return (
      <div className="space-y-6">
        {back}
        <Card className="p-0">
          <StatePanel className="py-14" icon={<ShieldCheck aria-hidden />} title="دسترسی به ورود داده ندارید" description="ورود داده مجوز «مدیریت سیستم» می‌خواهد." />
        </Card>
      </div>
    );
  }
  let job: ImportJobView | null = null;
  let locked: string | null = null;
  try {
    job = await getImportJob(id);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    if (e instanceof ApiError && e.status === 403) locked = e.message;
    else if (!(e instanceof ApiError)) throw e;
  }
  if (!job) {
    return (
      <div className="space-y-6">
        {back}
        {locked ? <Card className="p-0"><StatePanel tone="locked" className="py-14" icon={<Lock aria-hidden />} title="این ورود داده برای شما بسته است" description={locked} /></Card> : <Failed what="ورود داده" />}
      </div>
    );
  }
  const step = job.status === 'mapping' ? 1 : job.status === 'preview' ? 2 : 3;
  const problems = job.counts.error + job.counts.duplicate + job.counts.failed;
  return (
    <div className="space-y-6">
      {back}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold md:text-[28px]">ورود {job.targetLabel}</h1>
            <Badge tone={STATUS_TONE[job.status]}>{IMPORT_STATUS_LABELS[job.status]}</Badge>
          </div>
          <p className="mt-1 text-muted">
            <span dir="auto">{job.fileName}</span> · {formatNumber(job.counts.total)} ردیف · {job.actor.name} · {formatJalaliDateTime(new Date(job.createdAt))}
          </p>
        </div>
      </div>
      {job.status !== 'cancelled' ? (
        <>
          <ChevronSteps steps={STEPS} current={job.status === 'done' ? 4 : step} className="hidden md:flex" />
          <p className="text-[14px] font-medium text-muted md:hidden">مرحله‌ی {formatNumber(Math.min(step + 1, 4))} از ۴: {STEPS[Math.min(step, 3)]}</p>
        </>
      ) : (
        <Alert tone="info" title="این ورود لغو شد">هیچ ردیفی از این فایل ثبت نشد.</Alert>
      )}

      {job.status === 'mapping' ? (
        <Card className="p-4 md:p-5">
          <h2 className="font-semibold text-text-strong">کدام ستون فایل، کدام فیلد است؟</h2>
          <p className="mb-4 mt-1 text-[14px] text-muted">ستون‌هایی که نام‌شان شبیه فیلدها بود از پیش انتخاب شده‌اند. فیلدهای ستاره‌دار الزامی‌اند.</p>
          <ImportMapping job={job} />
        </Card>
      ) : null}

      {job.status === 'preview' || job.status === 'done' ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {job.status === 'done' ? (
              <>
                <StatTile label="ثبت شد" value={formatNumber(job.counts.created)} marker={<CheckCircle2 aria-hidden className="size-4 text-success" />} />
                <StatTile label="ثبت نشد (تغییر پس از پیش‌نمایش)" value={formatNumber(job.counts.failed)} />
              </>
            ) : (
              <>
                <StatTile label="آماده" value={formatNumber(job.counts.ok)} />
                <StatTile label="آماده با هشدار" value={formatNumber(job.counts.warning)} />
              </>
            )}
            <StatTile label="تکراری" value={formatNumber(job.counts.duplicate)} />
            <StatTile label="خطا" value={formatNumber(job.counts.error)} />
          </div>
          {job.status === 'preview' ? (
            <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
              <p className="text-[14px] leading-7">
                {job.canCommit ? `${formatNumber(job.counts.ok + job.counts.warning)} ردیف آماده‌ی ورود است.` : 'هیچ ردیفی آماده‌ی ورود نیست؛ فایل را اصلاح کنید و دوباره بارگذاری کنید.'}
                {problems ? ' ردیف‌های خطادار و تکراری وارد نمی‌شوند.' : ''}
              </p>
              <div className="flex flex-wrap gap-2">
                <ImportCommit job={job} />
                <CancelImport job={job} />
              </div>
            </Card>
          ) : (
            <Alert tone={job.counts.failed ? 'warning' : 'success'} title="ورود انجام شد" action={<Link href={DATA} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>ورود دیگر</Link>}>
              {formatNumber(job.counts.created)} ردیف ثبت شد{job.finishedAt ? ` (${formatJalaliDateTime(new Date(job.finishedAt))})` : ''}. هر رکورد در تاریخچه‌ی فعالیت آمده است.
            </Alert>
          )}
          <section aria-labelledby="rows-title" className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 id="rows-title" className="text-lg font-semibold text-text-strong">ردیف‌ها</h2>
              {problems ? (
                <a href={importProblemsHref(job.id)} download className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
                  <FileDown aria-hidden className="size-4" />
                  دریافت ردیف‌های مشکل‌دار (CSV)
                </a>
              ) : null}
            </div>
            <Card className="min-w-0 overflow-hidden p-0">
              <RowsTable rows={job.rows} done={job.status === 'done'} />
              {job.rows.length < job.counts.total ? <p className="border-t border-border px-4 py-3 text-[13.5px] text-muted">{formatNumber(job.rows.length)} ردیف اول نمایش داده شده (ردیف‌های مشکل‌دار اول). همه‌ی ردیف‌های مشکل‌دار در فایل CSV هست.</p> : null}
            </Card>
          </section>
          {job.status === 'preview' ? (
            <details className="group rounded-card border border-border bg-surface">
              <summary className="cursor-pointer list-none px-4 py-3 font-medium text-link marker:hidden">تغییر نگاشت ستون‌ها</summary>
              <div className="border-t border-border p-4"><ImportMapping job={job} /></div>
            </details>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function RowsTable({ rows, done }: { rows: ImportRowResult[]; done: boolean }) {
  return (
    <Table aria-label="نتیجه‌ی بررسی ردیف‌ها">
      <THead>
        <tr>
          <TH numeric>ردیف فایل</TH>
          <TH>عنوان</TH>
          <TH>وضعیت</TH>
          <TH>توضیح</TH>
        </tr>
      </THead>
      <TBody>
        {rows.map((r) => (
          <TR key={r.line}>
            <TD numeric className="h-12 w-24">{formatNumber(r.line)}</TD>
            <TD className="h-12 min-w-[160px] font-medium" dir="auto">{r.label}</TD>
            <TD className="h-12 whitespace-nowrap">
              {done && r.outcome ? (
                <Badge tone={r.outcome === 'created' ? 'success' : 'danger'}>{r.outcome === 'created' ? 'ثبت شد' : 'ثبت نشد'}</Badge>
              ) : (
                <Badge tone={ROW_TONE[r.status]}>{IMPORT_ROW_STATUS_LABELS[r.status]}</Badge>
              )}
            </TD>
            <TD className="h-12 min-w-[240px] py-2 text-[14px] leading-6">{r.messages.length ? r.messages.join(' ') : <span className="text-muted">—</span>}</TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
}
