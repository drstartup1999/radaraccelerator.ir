import type { AdminUserPage } from '@radar/contracts';
import { Avatar, buttonVariants, cn, StatePanel, Table, TBody, TD, TH, THead, TR } from '@radar/ui';
import { ChevronLeft, SearchX } from 'lucide-react';
import Link from 'next/link';
import { formatNumber, formatSince, toPersianDigits } from '@/lib/format';
import { roleSummary, StatusBadge, USERS_BASE } from './bits';

const phone = (m: string) => toPersianDigits(`${m.slice(0, 4)} ${m.slice(4, 7)} ${m.slice(7)}`);

/** The users table on wide screens and stacked rows on phones; both link to the user's page. */
export function UserList({ data, query }: { data: AdminUserPage; query: URLSearchParams }) {
  if (!data.items.length) {
    const filtered = [...query.keys()].some((k) => k !== 'page');
    return (
      <StatePanel
        className="py-14"
        icon={<SearchX aria-hidden />}
        title={filtered ? 'کاربری با این مشخصات پیدا نشد' : 'هنوز کاربری نیست'}
        description={filtered ? 'جست‌وجو یا فیلترها را تغییر دهید.' : undefined}
        action={filtered ? <Link href={USERS_BASE} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>پاک کردن فیلترها</Link> : undefined}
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
    return sp.size ? `${USERS_BASE}?${sp}` : USERS_BASE;
  };
  return (
    <>
      <div className="hidden md:block">
        <Table aria-label="کاربران">
          <THead>
            <tr>
              <TH>کاربر</TH>
              <TH>نقش</TH>
              <TH>وضعیت</TH>
              <TH>آخرین ورود</TH>
              <TH><span className="sr-only">باز کردن</span></TH>
            </tr>
          </THead>
          <TBody>
            {data.items.map((u) => (
              <TR key={u.id} className="group relative hover:bg-surface-2/60">
                <TD>
                  <div className="flex items-center gap-3">
                    <Avatar name={u.fullName} size={36} />
                    <div className="min-w-0">
                      <Link href={`${USERS_BASE}/${u.id}`} className="font-medium text-text-strong after:absolute after:inset-0 hover:underline">{u.fullName}</Link>
                      <div className="text-xs text-muted" dir="ltr">{phone(u.mobile)}</div>
                    </div>
                  </div>
                </TD>
                <TD className="max-w-[320px] text-muted">{roleSummary(u)}</TD>
                <TD><StatusBadge status={u.status} /></TD>
                <TD className="whitespace-nowrap text-muted">{u.lastSeenAt ? formatSince(new Date(u.lastSeenAt)) : 'هنوز وارد نشده'}</TD>
                <TD className="w-10 text-end text-muted"><ChevronLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden /></TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </div>
      <ul className="divide-y divide-border md:hidden" aria-label="کاربران">
        {data.items.map((u) => (
          <li key={u.id}>
            <Link href={`${USERS_BASE}/${u.id}`} className="flex items-center gap-3 px-3 py-3.5 hover:bg-surface-2/60">
              <Avatar name={u.fullName} size={40} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium text-text-strong">{u.fullName}</span>
                  <StatusBadge status={u.status} />
                </div>
                <div className="mt-0.5 truncate text-sm text-muted">{roleSummary(u)}</div>
                <div className="mt-0.5 text-xs text-muted" dir="ltr">{phone(u.mobile)}</div>
              </div>
            </Link>
          </li>
        ))}
      </ul>
      <nav aria-label="صفحه‌بندی" className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-3 py-3 text-sm text-muted">
        <span>
          {formatNumber(from)} تا {formatNumber(to)} از {formatNumber(data.total)}
        </span>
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
