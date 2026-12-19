import { PARTNER_REQUEST_KIND_LABELS, PARTNER_REQUEST_STATUS_LABELS, PARTNER_STATUS_LABELS, type PartnerCard, type PartnerRequestEntry, type PartnerRequestRow, type PartnerRequestStatus, type PartnerStatus } from '@radar/contracts';
import { Badge, Card, cn, StatePanel } from '@radar/ui';
import { Building2, ChevronLeft, Gift, Globe2, Inbox } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { formatJalaliDate } from '@/lib/format';
import { partnerLogo } from './paths';

export const day = (iso: string) => formatJalaliDate(new Date(iso), { dateStyle: 'medium' });

const REQUEST_TONE: Record<PartnerRequestStatus, 'warning' | 'primary' | 'success' | 'neutral'> = { submitted: 'warning', in_progress: 'primary', introduced: 'success', closed: 'neutral' };
export function RequestStatusBadge({ status }: { status: PartnerRequestStatus }) {
  return <Badge tone={REQUEST_TONE[status]} dot>{PARTNER_REQUEST_STATUS_LABELS[status]}</Badge>;
}

const PARTNER_TONE: Record<PartnerStatus, 'success' | 'warning' | 'neutral'> = { published: 'success', draft: 'warning', archived: 'neutral' };
export function PartnerStatusBadge({ status }: { status: PartnerStatus }) {
  return <Badge tone={PARTNER_TONE[status]} dot>{PARTNER_STATUS_LABELS[status]}</Badge>;
}

/** Logo on a neutral tile; organisations without a logo show a building icon, never invented artwork. */
export function PartnerLogo({ p, scope, size = 56 }: { p: Pick<PartnerCard, 'id' | 'name' | 'hasLogo'>; scope: 'company' | 'admin'; size?: number }) {
  return (
    <span className="flex shrink-0 items-center justify-center overflow-hidden rounded-[12px] border border-border bg-surface" style={{ width: size, height: size }}>
      {p.hasLogo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={partnerLogo(scope, p.id)} alt={`لوگوی ${p.name}`} className="size-full object-contain p-1.5" loading="lazy" />
      ) : (
        <Building2 className="size-1/2 text-muted" aria-hidden />
      )}
    </span>
  );
}

export function PartnerCardView({ p, href, scope, footer }: { p: PartnerCard; href: string; scope: 'company' | 'admin'; footer?: ReactNode }) {
  return (
    <Card className="flex h-full flex-col gap-4 p-5">
      <div className="flex items-start gap-3">
        <PartnerLogo p={p} scope={scope} />
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-text-strong"><Link href={href} className="hover:underline">{p.name}</Link></h3>
          <p className="mt-1 line-clamp-3 text-sm leading-7 text-text">{p.summary}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">{p.categories.map((c) => <Badge key={c.id} tone="primary">{c.name}</Badge>)}</div>
      <div className="mt-auto space-y-1.5 border-t border-border pt-3 text-[13px] text-muted">
        {p.countries.length ? <p className="flex items-start gap-1.5"><Globe2 className="mt-0.5 size-3.5 shrink-0" aria-hidden /><span>{p.countries.join('، ')}</span></p> : null}
        {p.benefits ? <p className="flex items-center gap-1.5 text-text"><Gift className="size-3.5 shrink-0 text-accent" aria-hidden />شرایط ویژه برای شرکت‌های رادار</p> : null}
        {footer}
      </div>
    </Card>
  );
}

export function RequestRows({ rows, href, showCompany, empty }: { rows: PartnerRequestRow[]; href: (id: string) => string; showCompany?: boolean; empty: { title: string; text: string } }) {
  if (!rows.length) return <Card><StatePanel icon={<Inbox aria-hidden />} title={empty.title} description={empty.text} /></Card>;
  return (
    <Card className="min-w-0 overflow-hidden p-0">
      <ul className="divide-y divide-border">
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={href(r.id)} className="group flex items-center gap-3 px-5 py-4 hover:bg-surface-2/60">
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-text-strong">{r.partner.name}</span>
                  <RequestStatusBadge status={r.status} />
                </span>
                <span className="mt-1 block text-[13px] text-muted">
                  {[showCompany ? r.company.name : null, showCompany ? r.program.name : null, PARTNER_REQUEST_KIND_LABELS[r.kind], `ثبت ${day(r.createdAt)}`, r.updatedAt !== r.createdAt ? `آخرین تغییر ${day(r.updatedAt)}` : null].filter(Boolean).join('، ')}
                </span>
              </span>
              <ChevronLeft className="size-4 shrink-0 text-muted transition-transform group-hover:-translate-x-0.5" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Request history: each status change with the message to the company and, for staff, the internal note. */
export function History({ items }: { items: PartnerRequestEntry[] }) {
  return (
    <ol className="space-y-4">
      {items.map((e, i) => (
        <li key={i} className="relative ps-6">
          <span className={cn('absolute start-0 top-1.5 size-2.5 rounded-full', i === items.length - 1 ? 'bg-primary' : 'bg-border-strong')} aria-hidden />
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <RequestStatusBadge status={e.status} />
            <span className="text-muted">{`${e.by}، ${day(e.at)}`}</span>
          </div>
          {e.message ? <p className="mt-1.5 whitespace-pre-line text-sm leading-7">{e.message}</p> : null}
          {e.note ? <p className="mt-1.5 whitespace-pre-line rounded-[10px] bg-surface-2 px-3 py-2 text-[13px] leading-6 text-muted"><span className="font-medium text-text">یادداشت داخلی: </span>{e.note}</p> : null}
        </li>
      ))}
    </ol>
  );
}

export function Failed({ what }: { what: string }) {
  return (
    <Card role="alert" className="px-6 py-14 text-center">
      <div className="font-semibold text-text-strong">{what} بارگذاری نشد</div>
      <p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p>
    </Card>
  );
}

/** Admin › Companies & CRM. */
export function AdminCompaniesTabs({ active, open }: { active: 'companies' | 'crm' | 'issues' | 'partners' | 'requests'; open?: number }) {
  const tabs = [
    { key: 'companies', label: 'شرکت‌ها', href: '/admin/companies' },
    { key: 'crm', label: 'CRM داخلی', href: '/admin/companies/crm' },
    { key: 'issues', label: 'مشکلات و ریسک‌ها', href: '/admin/companies/issues' },
    { key: 'partners', label: 'شرکا و ارائه‌دهندگان خدمات', href: '/admin/companies/partners' },
    { key: 'requests', label: open ? `درخواست‌های معرفی (${open.toLocaleString('fa-IR')})` : 'درخواست‌های معرفی', href: '/admin/companies/partners/requests' },
  ] as const;
  return (
    <nav aria-label="بخش‌های شرکت‌ها و CRM" className="flex gap-1 overflow-x-auto border-b border-border">
      {tabs.map((t) => (
        <Link key={t.key} href={t.href} aria-current={active === t.key ? 'page' : undefined} className={cn('-mb-px flex h-11 shrink-0 items-center border-b-2 px-3 text-[14.5px] transition-colors', active === t.key ? 'border-primary font-semibold text-text-strong' : 'border-transparent text-muted hover:text-text')}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
