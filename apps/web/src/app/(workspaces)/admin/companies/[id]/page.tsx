import { Avatar, Card, StatePanel } from '@radar/ui';
import { Briefcase, CalendarDays, FolderKanban, ReceiptText, Users } from 'lucide-react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { COMPANIES_BASE } from '@/components/admin/companies/bits';
import { EnrollmentCard } from '@/components/admin/companies/enrollment-card';
import { companyOrdersHref } from '@/components/finance/paths';
import { BackLink } from '@/components/admin/users/bits';
import { requireModule } from '@/components/workspace/workspace-route';
import { formatJalaliDate, formatNumber, toPersianDigits } from '@/lib/format';
import { getAdminCompany } from '@/lib/server-api';

export const metadata: Metadata = { title: 'شرکت' };

const phone = (m: string) => toPersianDigits(`${m.slice(0, 4)} ${m.slice(4, 7)} ${m.slice(7)}`);

export default async function AdminCompanyPage({ params }: { params: Promise<{ id: string }> }) {
  const { me } = await requireModule('admin', 'admin.companies');
  const { id } = await params;
  const company = await getAdminCompany(id);
  if (!company) notFound();
  const canManage = me.adminPermissions.includes('companies.manage');
  const facts = [
    { icon: Briefcase, label: 'حوزه‌ی فعالیت', value: company.sector ?? 'ثبت نشده' },
    { icon: Users, label: 'اعضا', value: `${formatNumber(company.memberCount)} نفر` },
    { icon: FolderKanban, label: 'برنامه‌ها', value: company.enrollments.length ? `${formatNumber(company.enrollments.length)} برنامه` : 'هیچ' },
    { icon: CalendarDays, label: 'ثبت‌نام', value: formatJalaliDate(new Date(company.createdAt), { dateStyle: 'medium' }) },
  ];
  const members = [...company.members].sort((a, b) => (a.memberRole === b.memberRole ? 0 : a.memberRole === 'owner' ? -1 : 1));
  return (
    <div className="space-y-6">
      <BackLink href={COMPANIES_BASE}>شرکت‌ها</BackLink>
      <Card className="p-5 md:p-6">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar name={company.name} size={56} />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold md:text-[28px]">{company.name}</h1>
            <div className="mt-1 text-muted">{company.owner ? `مدیر تیم: ${company.owner.fullName}` : 'بدون مدیر تیم'}</div>
          </div>
          {me.adminPermissions.includes('finance.view') ? (
            <Link href={companyOrdersHref(company.id)} className="inline-flex min-h-11 items-center gap-2 rounded-control border border-border-strong px-4 text-[14.5px] font-medium text-text hover:bg-surface-2">
              <ReceiptText className="size-4" aria-hidden /> سابقه‌ی مالی
            </Link>
          ) : null}
        </div>
        <dl className="mt-5 grid gap-4 border-t border-border pt-5 sm:grid-cols-2 lg:grid-cols-4">
          {facts.map((f) => (
            <div key={f.label} className="flex items-start gap-3">
              <f.icon className="mt-0.5 size-[18px] shrink-0 text-muted" aria-hidden />
              <div className="min-w-0">
                <dt className="text-xs text-muted">{f.label}</dt>
                <dd className="truncate text-[15px] text-text-strong">{f.value}</dd>
              </div>
            </div>
          ))}
        </dl>
      </Card>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          {company.enrollments.length ? (
            company.enrollments.map((e) => <EnrollmentCard key={e.id} enrollment={e} canManage={canManage} />)
          ) : (
            <Card className="p-0">
              <StatePanel className="py-14" icon={<FolderKanban aria-hidden />} title="هنوز در برنامه‌ای ثبت‌نام نکرده است" description="وقتی شرکت در برنامه‌ای ثبت‌نام کند، وضعیت و کوچ‌هایش این‌جا دیده می‌شود." />
            </Card>
          )}
        </div>
        <Card className="self-start p-5 md:p-6">
          <h2 className="text-lg font-semibold">اعضای تیم</h2>
          <ul className="mt-4 space-y-4">
            {members.map((m) => (
              <li key={m.id} className="flex items-center gap-3">
                <Avatar name={m.fullName} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate font-medium text-text-strong">{m.fullName}</span>
                    {m.memberRole === 'owner' ? <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs text-link">مدیر تیم</span> : null}
                  </div>
                  <div className="text-xs text-muted" dir="ltr">{phone(m.mobile)}</div>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
