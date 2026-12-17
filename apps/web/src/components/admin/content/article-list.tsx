import { ARTICLE_TYPE_LABEL, isScheduled, type AdminArticlePage } from '@radar/contracts';
import { buttonVariants, cn, StatePanel, Table, TBody, TD, TH, THead, TR } from '@radar/ui';
import { ChevronLeft, Newspaper, SearchX, Star } from 'lucide-react';
import Link from 'next/link';
import { formatJalaliDateTime, formatNumber, formatSince } from '@/lib/format';
import { articleHref, ContentStatusBadge, NEWS_BASE } from './bits';

const when = (a: { status: string; publishedAt: string | null }) => (a.publishedAt && a.status !== 'draft' ? formatJalaliDateTime(new Date(a.publishedAt)) : '—');

/** News & blog posts: a table on wide screens, stacked rows on phones. */
export function ArticleList({ data, query }: { data: AdminArticlePage; query: URLSearchParams }) {
  if (!data.items.length) {
    const filtered = [...query.keys()].some((k) => k !== 'page');
    return (
      <StatePanel
        className="py-14"
        icon={filtered ? <SearchX aria-hidden /> : <Newspaper aria-hidden />}
        title={filtered ? 'مطلبی با این مشخصات پیدا نشد' : 'هنوز خبر یا یادداشتی نیست'}
        description={filtered ? 'جست‌وجو یا فیلترها را تغییر دهید.' : 'اولین خبر یا یادداشت بلاگ را بنویسید.'}
        action={filtered ? <Link href={NEWS_BASE} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>پاک کردن فیلترها</Link> : undefined}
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
    return sp.size ? `${NEWS_BASE}?${sp}` : NEWS_BASE;
  };
  return (
    <>
      <div className="hidden md:block">
        <Table aria-label="اخبار و بلاگ">
          <THead>
            <tr>
              <TH>عنوان</TH>
              <TH>نوع</TH>
              <TH>وضعیت</TH>
              <TH>انتشار</TH>
              <TH>آخرین تغییر</TH>
              <TH><span className="sr-only">باز کردن</span></TH>
            </tr>
          </THead>
          <TBody>
            {data.items.map((a) => (
              <TR key={a.id} className="group relative hover:bg-surface-2/60">
                <TD className="max-w-[420px]">
                  <div className="flex items-center gap-2">
                    {a.featured ? <Star className="size-4 shrink-0 fill-accent text-accent" aria-label="ویژه" /> : null}
                    <Link href={articleHref(a.id)} className="truncate font-medium text-text-strong after:absolute after:inset-0 hover:underline">{a.title}</Link>
                  </div>
                  <div className="truncate text-xs text-muted" dir="ltr">/news/{a.slug}</div>
                </TD>
                <TD className="text-muted">{ARTICLE_TYPE_LABEL[a.type]}</TD>
                <TD><ContentStatusBadge status={a.status} scheduled={isScheduled(a)} /></TD>
                <TD className="whitespace-nowrap text-muted">{when(a)}</TD>
                <TD className="whitespace-nowrap text-muted">{formatSince(new Date(a.updatedAt))}</TD>
                <TD className="w-10 text-end text-muted"><ChevronLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden /></TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </div>
      <ul className="divide-y divide-border md:hidden" aria-label="اخبار و بلاگ">
        {data.items.map((a) => (
          <li key={a.id}>
            <Link href={articleHref(a.id)} className="flex items-start gap-3 px-3 py-3.5 hover:bg-surface-2/60">
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-start gap-2">
                  {a.featured ? <Star className="mt-1 size-4 shrink-0 fill-accent text-accent" aria-label="ویژه" /> : null}
                  <span className="font-medium leading-7 text-text-strong">{a.title}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                  <ContentStatusBadge status={a.status} scheduled={isScheduled(a)} />
                  <span>{ARTICLE_TYPE_LABEL[a.type]}</span>
                  <span>{when(a)}</span>
                </div>
              </div>
              <ChevronLeft className="mt-1.5 size-4 shrink-0 text-muted" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      <nav aria-label="صفحه‌بندی" className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-3 py-3 text-sm text-muted">
        <span>{`${formatNumber(from)} تا ${formatNumber(to)} از ${formatNumber(data.total)}`}</span>
        <div className="flex gap-2">
          {[
            { href: data.page > 1 ? pageHref(data.page - 1) : null, label: 'قبلی' },
            { href: data.page < pages ? pageHref(data.page + 1) : null, label: 'بعدی' },
          ].map((l) =>
            l.href ? (
              <Link key={l.label} href={l.href} className={cn(buttonVariants({ variant: 'secondary' }), 'min-w-20')}>{l.label}</Link>
            ) : (
              <span key={l.label} aria-disabled className={cn(buttonVariants({ variant: 'secondary' }), 'pointer-events-none min-w-20 opacity-50')}>{l.label}</span>
            ),
          )}
        </div>
      </nav>
    </>
  );
}
