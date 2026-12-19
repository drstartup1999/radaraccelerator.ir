import { APP_ENV_LABELS, INTEGRATION_STATUS_LABELS, type IntegrationKey, type IntegrationStatus, type IntegrationView } from '@radar/contracts';
import { Alert, Badge, Card, StatePanel } from '@radar/ui';
import { ChevronLeft, CreditCard, DatabaseBackup, HardDrive, KeyRound, Lock, Mail, MessageSquareText, Palette, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { BackLink } from '@/components/admin/users/bits';
import { FINANCE_SETTINGS } from '@/components/finance/paths';
import { requireModule } from '@/components/workspace/workspace-route';
import { formatJalaliDateTime } from '@/lib/format';
import { getSystemStatus } from '@/lib/server-api';
import { BACKUP, REPORTS_BASE } from './paths';

/** Admin › Reports & system management › System settings and integrations (Admin §10.6; 7.3f, P-68). Read-only. */

const TONE: Record<IntegrationStatus, 'success' | 'warning' | 'danger' | 'neutral'> = { ready: 'success', test: 'warning', missing: 'danger', off: 'neutral' };
const ICON: Record<IntegrationKey, LucideIcon> = { sms: MessageSquareText, email: Mail, payment: CreditCard, files: HardDrive, backup: DatabaseBackup };
const MANAGE: Record<NonNullable<IntegrationView['manage']>, { href: string; label: string }> = {
  'finance-settings': { href: FINANCE_SETTINGS, label: 'تنظیمات مالی' },
  backup: { href: BACKUP, label: 'پشتیبان‌گیری و بازیابی' },
};
const BRAND = '/admin/content/brand';

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex flex-col gap-0.5 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={mono ? 'min-w-0 break-all font-mono text-[13px] text-text-strong' : 'text-text-strong'}>{mono ? <bdi dir="ltr">{value}</bdi> : value}</dd>
    </div>
  );
}

function Integration({ i }: { i: IntegrationView }) {
  const Icon = ICON[i.key];
  const manage = i.manage ? MANAGE[i.manage] : null;
  return (
    <Card className="flex h-full flex-col p-5" aria-labelledby={`int-${i.key}`}>
      <div className="flex items-start justify-between gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-[12px] bg-primary-soft text-link"><Icon className="size-[22px]" aria-hidden /></span>
        <Badge tone={TONE[i.status]} dot className="whitespace-nowrap">{INTEGRATION_STATUS_LABELS[i.status]}</Badge>
      </div>
      <h3 id={`int-${i.key}`} className="mt-4 font-semibold text-text-strong">{i.title}</h3>
      <div className="mt-0.5 text-[13px] text-muted">{i.provider}</div>
      <p className="mt-3 text-[14px] leading-7">{i.detail}</p>
      {i.secrets.length ? (
        <ul className="mt-3 space-y-1.5" aria-label={`متغیرهای محیطی ${i.title}`}>
          {i.secrets.map((s) => (
            <li key={s.name} className="flex items-center justify-between gap-3 text-[13px]">
              <span className="font-mono text-muted" dir="ltr">{s.name}</span>
              <span className={s.set ? 'text-success' : 'text-muted'}>{s.set ? 'تنظیم شده' : 'تنظیم نشده'}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-auto pt-4 text-[13px]">
        {manage ? (
          <Link href={manage.href} className="inline-flex min-h-11 items-center gap-1 font-medium text-link hover:underline">
            {`تغییر در ${manage.label}`}
            <ChevronLeft className="size-4" aria-hidden />
          </Link>
        ) : (
          <span className="inline-flex min-h-11 items-center gap-1.5 text-muted"><KeyRound className="size-4" aria-hidden />در متغیرهای محیطی سرور تنظیم می‌شود</span>
        )}
      </div>
    </Card>
  );
}

export async function SystemPage() {
  const { me } = await requireModule('admin', 'admin.reports');
  const back = <BackLink href={REPORTS_BASE}>گزارش‌ها و مدیریت سیستم</BackLink>;
  const head = (
    <div className="min-w-0">
      <h1 className="text-2xl font-bold md:text-[28px]">تنظیمات سیستم و اتصال‌ها</h1>
      <p className="mt-1 max-w-3xl text-muted">محیط اجرا، تنظیمات عمومی و وضعیت اتصال پلتفرم به سرویس‌های بیرونی. هر تنظیمی که از پنل تغییر می‌کند در بخش خودش ویرایش می‌شود.</p>
    </div>
  );
  if (!me.adminPermissions.includes('system.manage')) {
    return (
      <div className="space-y-6">
        {back}
        {head}
        <Card><StatePanel icon={<Lock aria-hidden />} title="این بخش مجوز «مدیریت سیستم» می‌خواهد" description="تنظیمات سیستم و اتصال‌ها فقط برای مدیرانی است که مجوز «مدیریت سیستم» دارند. از مدیر کل بخواهید آن را به نمایه‌ی شما بدهد." /></Card>
      </div>
    );
  }
  const data = await getSystemStatus().catch(() => null);
  if (!data) {
    return (
      <div className="space-y-6">
        {back}
        {head}
        <Card role="alert" className="px-6 py-14 text-center">
          <div className="font-semibold text-text-strong">وضعیت سیستم بارگذاری نشد</div>
          <p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p>
        </Card>
      </div>
    );
  }
  const g = data.general;
  const notReady = data.integrations.filter((i) => i.status === 'missing' || i.status === 'test');
  return (
    <div className="space-y-6">
      {back}
      {head}
      {notReady.length ? (
        <Alert tone="warning" title={`${notReady.length.toLocaleString('fa-IR')} اتصال هنوز برای راه‌اندازی آماده نیست`}>
          {`${notReady.map((i) => i.title).join('، ')}. پیش از راه‌اندازی اصلی باید سرویس واقعی آن‌ها انتخاب و وصل شود.`}
        </Alert>
      ) : null}
      <Alert tone="info" title="کلیدها و رمزها در پنل نیستند">
        کلیدهای API، رمزها و نشانی پایگاه داده فقط در متغیرهای محیطی سرور تنظیم می‌شوند. این صفحه فقط نام آن‌ها و تنظیم بودن یا نبودنشان را نشان می‌دهد و هیچ مقداری را به مرورگر نمی‌فرستد.
      </Alert>

      <section className="space-y-3" aria-labelledby="sys-integrations">
        <h2 id="sys-integrations" className="text-lg font-semibold">اتصال سرویس‌ها</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.integrations.map((i) => <Integration key={i.key} i={i} />)}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-3" aria-labelledby="sys-general">
          <h2 id="sys-general" className="text-lg font-semibold">تنظیمات عمومی</h2>
          <Card className="p-0">
            <dl className="divide-y divide-border">
              <Row label="محیط اجرا" value={APP_ENV_LABELS[g.env]} />
              <Row label="منطقه‌ی زمانی" value="تهران (Asia/Tehran)" />
              <Row label="تقویم نمایش" value={g.calendar} />
              <Row label="واحد پول" value={g.currency} />
              <Row label="نشانی وب‌سایت" value={g.webOrigin} mono />
            </dl>
          </Card>
        </section>
        <section className="space-y-3" aria-labelledby="sys-runtime">
          <h2 id="sys-runtime" className="text-lg font-semibold">نسخه و اجرا</h2>
          <Card className="p-0">
            <dl className="divide-y divide-border">
              <Row label="نسخه‌ی برنامه" value={g.version ?? 'ثبت نشده'} mono={!!g.version} />
              <Row label="نسخه‌ی ساختار پایگاه داده" value={g.schemaVersion ?? '—'} mono />
              <Row label="آخرین راه‌اندازی سرور" value={formatJalaliDateTime(new Date(g.startedAt))} />
            </dl>
          </Card>
          {me.adminPermissions.includes('content.brand') ? (
          <Link href={BRAND} className="group block rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
            <Card className="flex items-center gap-4 p-4 transition-colors group-hover:border-border-strong">
              <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-surface-2 text-link"><Palette className="size-5" aria-hidden /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-text-strong">نام، لوگو و رنگ‌های پلتفرم</span>
                <span className="block text-[13px] text-muted">در «وب‌سایت و محتوا › برند و ظاهر» تنظیم می‌شوند.</span>
              </span>
              <ChevronLeft className="size-4 text-muted" aria-hidden />
            </Card>
          </Link>
          ) : null}
        </section>
      </div>
    </div>
  );
}
