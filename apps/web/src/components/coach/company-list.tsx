import type { CoachCompanyPage, CoachCompanyRow } from '@radar/contracts';
import { Avatar, Badge, buttonVariants, cn, StatePanel, Table, TBody, TD, TH, THead, TR } from '@radar/ui';
import { Building2, ChevronLeft, SearchX } from 'lucide-react';
import Link from 'next/link';
import { formatNumber } from '@/lib/format';
import { COACH_COMPANIES, CoachStatusBadge, coachCompanyHref, joinNames } from './bits';

const coachLine = (c: CoachCompanyRow) => (c.enrollment.coaches.length ? joinNames(c.enrollment.coaches.map((p) => p.fullName)) : null);
const meta = (c: CoachCompanyRow) => [c.sector, c.city].filter(Boolean).join(' · ') || 'حوزه‌ی فعالیت وارد نشده';

/** Companies in the coach's programs: a table on wide screens, stacked rows on phones. */
export function CoachCompanyList({ data, query }: { data: CoachCompanyPage; query: URLSearchParams }) {
  if (!data.items.length) {
    const filtered = [...query.keys()].some((k) => k !== 'page');
    return (
      <StatePanel
        className="py-14"
        icon={filtered ? <SearchX aria-hidden /> : <Building2 aria-hidden />}
        title={filtered ? 'شرکتی با این مشخصات پیدا نشد' : data.programs.length ? 'هنوز شرکتی درخواست نداده است' : 'هنوز کوچ برنامه‌ای نیستید'}
        description={
          filtered
            ? 'جست‌وجو یا فیلترها را تغییر دهید.'
            : data.programs.length
              ? 'شرکت‌ها از وقتی درخواست پذیرش را ارسال کنند در این فهرست دیده می‌شوند.'
              : 'مدیر برنامه شما را به کادر برنامه اضافه می‌کند؛ بعد از آن شرکت‌های همان برنامه این‌جا می‌آیند.'
        }
        action={filtered ? <Link href={COACH_COMPANIES} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>پاک کردن فیلترها</Link> : undefined}
      />
    );
  }
  const from = (data.page - 1) * data.pageSize + 1;
  const to = from + data.items.length - 1;
  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));
  const pageHref = (p: number) => {
    const sp = new URLSearchParams(query);
    if (p > 1) sp.set('page', String(p));
    else sp.delete('page');
    return sp.size ? `${COACH_COMPANIES}?${sp}` : COACH_COMPANIES;
  };
  return (
    <>
      <div className="hidden md:block">
        <Table aria-label="شرکت‌ها">
          <THead>
            <tr>
              <TH>شرکت</TH>
              <TH>برنامه و وضعیت</TH>
              <TH>کوچ‌های تگ‌شده</TH>
              <TH>اعضا</TH>
              <TH><span className="sr-only">باز کردن</span></TH>
            </tr>
          </THead>
          <TBody>
            {data.items.map((c) => {
              const coaches = coachLine(c);
              return (
                <TR key={c.id} className="group relative align-top hover:bg-surface-2/60">
                  <TD>
                    <div className="flex items-center gap-3">
                      <Avatar name={c.name} size={36} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link href={coachCompanyHref(c.id)} className="font-medium text-text-strong after:absolute after:inset-0 hover:underline">{c.name}</Link>
                          {c.mine ? <Badge tone="primary">شرکت من</Badge> : null}
                        </div>
                        <div className="text-xs text-muted">{meta(c)}</div>
                      </div>
                    </div>
                  </TD>
                  <TD className="max-w-[340px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="min-w-0 truncate text-text-strong">{c.enrollment.programTitle}</span>
                      <CoachStatusBadge status={c.enrollment.status} />
                    </div>
                  </TD>
                  <TD className={cn('max-w-[220px]', coaches ? 'text-text' : 'text-muted')}>{coaches ?? 'هنوز کوچی تگ نشده'}</TD>
                  <TD className="whitespace-nowrap text-muted">{formatNumber(c.memberCount)} نفر</TD>
                  <TD className="w-10 text-end text-muted"><ChevronLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden /></TD>
                </TR>
              );
            })}
          </TBody>
        </Table>
      </div>
      <ul className="divide-y divide-border md:hidden" aria-label="شرکت‌ها">
        {data.items.map((c) => {
          const coaches = coachLine(c);
          return (
            <li key={c.id}>
              <Link href={coachCompanyHref(c.id)} className="flex items-start gap-3 px-3 py-3.5 hover:bg-surface-2/60">
                <Avatar name={c.name} size={40} />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-medium text-text-strong">{c.name}</span>
                      {c.mine ? <Badge tone="primary">شرکت من</Badge> : null}
                    </div>
                    <div className="truncate text-xs text-muted">{meta(c)}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="min-w-0 truncate">{c.enrollment.programTitle}</span>
                    <CoachStatusBadge status={c.enrollment.status} />
                  </div>
                  {coaches ? <div className="text-xs text-muted">کوچ: {coaches}</div> : null}
                </div>
                <ChevronLeft className="mt-2.5 size-4 shrink-0 text-muted" aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>
      <nav aria-label="صفحه‌بندی" className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-3 py-3 text-sm text-muted">
        <span>{formatNumber(from)} تا {formatNumber(to)} از {formatNumber(data.total)}</span>
        <div className="flex gap-2">
          <PageLink href={data.page > 1 ? pageHref(data.page - 1) : null}>قبلی</PageLink>
          <PageLink href={data.page < pages ? pageHref(data.page + 1) : null}>بعدی</PageLink>
        </div>
      </nav>
    </>
  );
}

function PageLink({ href, children }: { href: string | null; children: string }) {
  const cls = cn(buttonVariants({ variant: 'secondary' }), 'min-w-20');
  return href ? <Link href={href} className={cls}>{children}</Link> : <span aria-disabled className={cn(cls, 'pointer-events-none opacity-50')}>{children}</span>;
}
