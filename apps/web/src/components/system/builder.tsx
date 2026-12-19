import { reportCellText, reportDefinitionSchema, type ReportBuilderHome, type ReportDefinition, type ReportResult, type ReportSourceView, type SavedReportRow } from '@radar/contracts';
import { Alert, Badge, buttonVariants, Card, cn, StatePanel, Table, TBody, TD, TH, THead, TR } from '@radar/ui';
import { ChevronLeft, Download, FileBarChart, FileSearch, Lock, SearchX, ShieldCheck, TriangleAlert, Users } from 'lucide-react';
import Link from 'next/link';
import { BackLink } from '@/components/admin/users/bits';
import { Failed } from '@/components/finance/bits';
import { requireModule } from '@/components/workspace/workspace-route';
import { formatJalaliDate, formatNumber } from '@/lib/format';
import { getReportBuilder, runReport } from '@/lib/server-api';
import { BuilderEditor } from './builder-editor';
import { DeleteSavedReport, SaveReport } from './builder-saved';
import { builderExportHref, builderHref, BUILDER, REPORTS_BASE } from './paths';

/** Admin › Reports & System › Report builder (Admin §10.1; 7.3b, P-63). */

type Search = { r?: string; source?: string; saved?: string; page?: string };
const UUID = /^[0-9a-f-]{36}$/i;

function parseDef(raw: string | undefined): ReportDefinition | null {
  if (!raw || raw.length > 8000) return null;
  try {
    const p = reportDefinitionSchema.safeParse(JSON.parse(raw));
    return p.success ? p.data : null;
  } catch {
    return null;
  }
}

const defaultsOf = (s: ReportSourceView): ReportDefinition => ({ source: s.key, columns: s.defaultColumns, filters: [], match: 'all', sort: s.defaultSort, q: '' });

export async function BuilderPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { me } = await requireModule('admin', 'admin.reports');
  const sp = await searchParams;
  const allowed = me.adminPermissions.includes('reports.view');
  const header = (
    <>
      <BackLink href={REPORTS_BASE}>گزارش‌ها و مدیریت سیستم</BackLink>
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-[28px]">گزارش‌ساز</h1>
        <p className="mt-1 max-w-3xl text-muted">منبع داده را انتخاب کنید، ستون‌ها و فیلترها را بچینید و گزارش را ذخیره کنید یا خروجی بگیرید. هر منبع فقط برای مدیرانی باز است که مجوز آن بخش را دارند.</p>
      </div>
    </>
  );
  if (!allowed) {
    return (
      <div className="space-y-6">
        {header}
        <Card className="p-0">
          <StatePanel className="py-14" icon={<ShieldCheck aria-hidden />} title="دسترسی به گزارش‌ساز ندارید" description="ساختن گزارش مجوز «گزارش‌ها و تحلیل — دیدن» می‌خواهد. از مدیر سامانه بخواهید آن را به پروفایل مجوز شما اضافه کند." />
        </Card>
      </div>
    );
  }
  const home = await getReportBuilder().catch(() => null);
  if (!home) {
    return (
      <div className="space-y-6">
        {header}
        <Failed what="گزارش‌ساز" />
      </div>
    );
  }

  const saved = sp.saved && UUID.test(sp.saved) ? (home.saved.find((s) => s.id === sp.saved) ?? null) : null;
  const fromUrl = parseDef(sp.r);
  const picked = !fromUrl && sp.source ? home.sources.find((s) => s.key === sp.source && !s.locked) : undefined;
  const def = fromUrl ?? (picked ? defaultsOf(picked) : null);
  if (!def) return <Home home={home} header={header} broken={!!sp.r} />;

  const source = home.sources.find((s) => s.key === def.source);
  if (!source || source.locked) {
    return (
      <div className="space-y-6">
        {header}
        <Card className="p-0">
          <StatePanel tone="locked" className="py-14" icon={<Lock aria-hidden />} title={source ? `منبع «${source.label}» برای شما بسته است` : 'این منبع داده وجود ندارد'} description={source?.locked ?? 'ممکن است حذف یا نامش عوض شده باشد.'} action={<Link href={BUILDER} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>بازگشت به گزارش‌ساز</Link>} />
        </Card>
      </div>
    );
  }
  const page = Math.min(100_000, Math.max(1, Number.parseInt(sp.page ?? '1', 10) || 1));
  const run = await runReport(JSON.stringify(def), page).catch(() => null);

  return (
    <div className="space-y-6">
      {header}
      <Card className="min-w-0 overflow-hidden p-0">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-4 py-4 md:px-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="primary">{source.group}</Badge>
              {saved ? <Badge tone="neutral">گزارش ذخیره‌شده</Badge> : null}
            </div>
            <h2 className="mt-2 text-lg font-semibold text-text-strong">{saved ? saved.name : source.label}</h2>
            <p className="mt-0.5 text-[14px] leading-7 text-muted">{saved?.description || source.description}</p>
          </div>
          <Link href={BUILDER} className={buttonVariants({ variant: 'ghost', size: 'sm' })}>تغییر منبع داده</Link>
        </div>
        <BuilderEditor key={JSON.stringify(def)} source={source} initial={def} saved={saved?.id} />
      </Card>
      {!run ? (
        <Failed what="نتیجه‌ی گزارش" />
      ) : !run.ok ? (
        <Alert tone="danger" icon={<TriangleAlert aria-hidden />} title="این گزارش اجرا نشد" action={<Link href={builderHref(defaultsOf(source))} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>شروع دوباره</Link>}>
          {run.message}
        </Alert>
      ) : (
        <Result r={run.result} saved={saved} />
      )}
    </div>
  );
}

function Home({ home, header, broken }: { home: ReportBuilderHome; header: React.ReactNode; broken: boolean }) {
  const groups = [...new Set(home.sources.map((s) => s.group))];
  const available = home.saved.filter((s) => s.available);
  return (
    <div className="space-y-6">
      {header}
      {broken ? <Alert tone="warning" title="نشانی گزارش خوانا نبود">تعریف گزارش در نشانی ناقص یا نامعتبر است. از یکی از منبع‌ها دوباره شروع کنید.</Alert> : null}
      <section aria-labelledby="saved-title" className="space-y-3">
        <h2 id="saved-title" className="text-lg font-semibold text-text-strong">گزارش‌های ذخیره‌شده</h2>
        <Card className="min-w-0 overflow-hidden p-0">
          {!home.saved.length ? (
            <StatePanel className="py-12" icon={<FileBarChart aria-hidden />} title="هنوز گزارشی ذخیره نشده است" description="یک منبع داده را در پایین انتخاب کنید، گزارش را بچینید و با «ذخیره‌ی گزارش» نگهش دارید تا هر بار با یک کلیک باز شود." />
          ) : (
            <ul className="divide-y divide-border">
              {home.saved.map((s) => <SavedItem key={s.id} s={s} />)}
            </ul>
          )}
        </Card>
        {home.saved.length && !available.length ? <p className="text-[14px] text-muted">گزارش‌های این فهرست به منبع‌هایی نیاز دارند که برای شما بسته است.</p> : null}
      </section>
      <section aria-labelledby="sources-title" className="space-y-4">
        <div>
          <h2 id="sources-title" className="text-lg font-semibold text-text-strong">ساخت گزارش تازه</h2>
          <p className="mt-0.5 text-[14px] text-muted">از کدام داده گزارش می‌خواهید؟</p>
        </div>
        {groups.map((g) => (
          <div key={g} className="space-y-2.5">
            <h3 className="text-[14px] font-medium text-muted">{g}</h3>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {home.sources.filter((s) => s.group === g).map((s) => <SourceCard key={s.key} s={s} />)}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

function SourceCard({ s }: { s: ReportSourceView }) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <h4 className="font-semibold text-text-strong">{s.label}</h4>
        {s.locked ? <Lock className="mt-0.5 size-4 shrink-0 text-muted" aria-label="بسته" /> : <ChevronLeft className="mt-1 size-4 shrink-0 text-muted transition-transform group-hover:-translate-x-0.5" aria-hidden />}
      </div>
      <p className="mt-1.5 text-[14px] leading-7 text-muted">{s.locked ?? s.description}</p>
      <p className="mt-2 text-[13px] text-muted">{formatNumber(s.fields.length)} ستون</p>
    </>
  );
  return s.locked ? (
    <Card className="h-full bg-surface-2/50 p-4 opacity-80" aria-disabled>{body}</Card>
  ) : (
    <Link href={`${BUILDER}?source=${s.key}`} className="group block rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
      <Card className="h-full p-4 transition-colors group-hover:border-border-strong">{body}</Card>
    </Link>
  );
}

function SavedItem({ s }: { s: SavedReportRow }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          {s.available ? (
            <Link href={builderHref(s.definition, { saved: s.id })} className="font-semibold text-link underline-offset-4 hover:underline">{s.name}</Link>
          ) : (
            <span className="font-semibold text-muted">{s.name}</span>
          )}
          {s.shared ? <Badge tone="primary"><Users aria-hidden className="size-3.5" /> مشترک</Badge> : null}
          {!s.available ? <Badge tone="neutral"><Lock aria-hidden className="size-3.5" /> منبع بسته</Badge> : null}
        </div>
        <p className="mt-0.5 text-[13.5px] text-muted">
          {s.sourceLabel} · {s.mine ? 'ساخته‌ی شما' : `ساخته‌ی ${s.owner.name}`} · به‌روزرسانی {formatJalaliDate(new Date(s.updatedAt), { dateStyle: 'medium' })}
        </p>
        {s.description ? <p className="mt-1 text-[14px] leading-7">{s.description}</p> : null}
      </div>
      {s.mine ? <DeleteSavedReport report={s} compact /> : null}
    </li>
  );
}

function Result({ r, saved }: { r: ReportResult; saved: SavedReportRow | null }) {
  const pages = Math.max(1, Math.ceil(r.total / r.pageSize));
  const cls = cn(buttonVariants({ variant: 'secondary' }), 'min-w-20');
  const numeric = (t: string) => t === 'number' || t === 'money';
  const hasTotals = r.columns.some((c) => r.totals[c.key] !== undefined);
  const filtered = r.definition.filters.length > 0 || !!r.definition.q;
  return (
    <section aria-labelledby="result-title" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="result-title" className="text-lg font-semibold text-text-strong">نتیجه</h2>
          <p className="mt-0.5 text-[14px] text-muted" role="status">
            {formatNumber(r.total)} ردیف{filtered ? ` از ${formatNumber(r.scanned)}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <SaveReport definition={r.definition} saved={saved} />
          {r.source.canExport ? (
            <>
              <a href={builderExportHref(r.definition, 'xlsx')} download className={buttonVariants({ variant: 'primary' })}>
                <Download aria-hidden className="size-4" />
                خروجی اکسل
              </a>
              <a href={builderExportHref(r.definition)} download className={buttonVariants({ variant: 'secondary' })}>
                CSV
              </a>
            </>
          ) : (
            <span className={cn(buttonVariants({ variant: 'secondary' }), 'pointer-events-none opacity-60')} aria-disabled title="خروجی گرفتن مجوز جداگانه می‌خواهد">
              <Lock aria-hidden className="size-4" />
              خروجی نیاز به مجوز دارد
            </span>
          )}
        </div>
      </div>
      {r.truncated ? <Alert tone="warning" title="فقط جدیدترین ردیف‌ها خوانده شد">این منبع بیش از {formatNumber(r.scanned)} ردیف دارد. برای نتیجه‌ی کامل، با فیلتر تاریخ یا برنامه دامنه را کوچک‌تر کنید.</Alert> : null}
      <Card className="min-w-0 overflow-hidden p-0">
        {!r.rows.length ? (
          filtered ? (
            <StatePanel className="py-14" icon={<SearchX aria-hidden />} title="ردیفی با این شرط‌ها نیست" description="فیلترها یا جست‌وجو را کم‌تر کنید." />
          ) : (
            <StatePanel className="py-14" icon={<FileSearch aria-hidden />} title="این منبع هنوز داده‌ای ندارد" description="وقتی در این بخش داده ثبت شود، این‌جا نمایش داده می‌شود." />
          )
        ) : (
          <>
            <Table aria-label={`نتیجه‌ی گزارش ${r.source.label}`}>
              <THead>
                <tr>{r.columns.map((c) => <TH key={c.key} numeric={numeric(c.type)}>{c.label}</TH>)}</tr>
              </THead>
              <TBody>
                {r.rows.map((row, i) => (
                  <TR key={i}>
                    {row.map((v, j) => {
                      const c = r.columns[j]!;
                      const text = reportCellText(c, v);
                      return (
                        <TD key={c.key} numeric={numeric(c.type)} className={cn('h-12 max-w-[320px]', c.type === 'text' ? 'min-w-[160px]' : 'whitespace-nowrap')}>
                          {text ? c.type === 'bool' ? <Badge tone={v ? 'success' : 'neutral'}>{text}</Badge> : <span className="line-clamp-2">{text}</span> : <span className="text-muted">—</span>}
                        </TD>
                      );
                    })}
                  </TR>
                ))}
              </TBody>
              {hasTotals ? (
                <tfoot>
                  <tr className="border-t-2 border-border bg-surface-2/60 font-semibold">
                    {r.columns.map((c, j) => (
                      <TD key={c.key} numeric={numeric(c.type)} className="h-12 whitespace-nowrap">
                        {r.totals[c.key] !== undefined ? reportCellText(c, r.totals[c.key]!) : j === 0 ? 'جمع همه‌ی ردیف‌ها' : ''}
                      </TD>
                    ))}
                  </tr>
                </tfoot>
              ) : null}
            </Table>
            {pages > 1 ? (
              <nav aria-label="صفحه‌بندی" className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-3 py-3 text-sm text-muted">
                <span>{formatNumber((r.page - 1) * r.pageSize + 1)} تا {formatNumber(Math.min(r.total, r.page * r.pageSize))} از {formatNumber(r.total)}</span>
                <div className="flex gap-2">
                  {r.page > 1 ? <Link href={builderHref(r.definition, { page: r.page - 1, saved: saved?.id })} className={cls}>قبلی</Link> : <span aria-disabled className={cn(cls, 'pointer-events-none opacity-50')}>قبلی</span>}
                  {r.page < pages ? <Link href={builderHref(r.definition, { page: r.page + 1, saved: saved?.id })} className={cls}>بعدی</Link> : <span aria-disabled className={cn(cls, 'pointer-events-none opacity-50')}>بعدی</span>}
                </div>
              </nav>
            ) : null}
          </>
        )}
      </Card>
    </section>
  );
}
