import type { AdminPermission } from '@radar/contracts';
import { Badge, Card } from '@radar/ui';
import { ChevronLeft, ClipboardList, DatabaseBackup, FileBarChart, History, Settings, ArrowDownUp, type LucideIcon } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { TEMPLATES_BASE } from '@/components/admin/templates/bits';
import { ACTIVITY, BACKUP, BUILDER, DATA, SYSTEM } from '@/components/system/paths';
import { requireModule } from '@/components/workspace/workspace-route';

export const metadata: Metadata = { title: 'گزارش‌ها و مدیریت سیستم' };

/** Admin spec §10, in its order. Only what is built links somewhere; the rest says when it comes. */
const SECTIONS: { title: string; description: string; icon: LucideIcon; href?: string; needs: AdminPermission[]; at?: string }[] = [
  { title: 'گزارش‌ساز', description: 'از داده‌های شرکت‌ها، پذیرش، وظایف، آموزش، جلسه‌ها، مالی و پشتیبانی گزارش بسازید، ذخیره کنید و خروجی بگیرید.', icon: FileBarChart, href: BUILDER, needs: ['reports.view'] },
  { title: 'تاریخچه‌ی فعالیت', description: 'چه کسی، چه زمانی، چه چیزی را تغییر داده است؛ با مقدار قبلی و تازه.', icon: History, href: ACTIVITY, needs: ['system.manage'] },
  { title: 'ورود و خروج داده', description: 'ورود گروهی کاربران کارشناس و شرکا از CSV یا اکسل با پیش‌نمایش، و خروجی اکسل و CSV.', icon: ArrowDownUp, href: DATA, needs: ['reports.export', 'system.manage'] },
  { title: 'پشتیبان‌گیری و بازیابی', description: 'نسخه‌ی پشتیبان روزانه و دستی از داده‌ها و فایل‌ها، و بازیابی کنترل‌شده با نسخه‌ی ایمنی.', icon: DatabaseBackup, href: BACKUP, needs: ['backup.manage'] },
  { title: 'قالب‌های فرم و ارزیابی', description: 'فرم درخواست، ارزیابی و گزارش را یک بار بسازید و در برنامه‌ها دوباره به کار ببرید.', icon: ClipboardList, href: TEMPLATES_BASE, needs: ['templates.view'] },
  { title: 'تنظیمات سیستم و اتصال‌ها', description: 'محیط اجرا، تنظیمات عمومی و وضعیت اتصال به پیامک، ایمیل، درگاه پرداخت، ذخیره‌ی فایل و پشتیبان‌گیری.', icon: Settings, href: SYSTEM, needs: ['system.manage'] },
];

export default async function ReportsPage() {
  const { me } = await requireModule('admin', 'admin.reports');
  const visible = SECTIONS.filter((s) => s.needs.some((p) => me.adminPermissions.includes(p)));
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold md:text-[28px]">گزارش‌ها و مدیریت سیستم</h1>
        <p className="mt-1 text-muted">ابزارهای گزارش، نگهداری و قالب‌های مشترک پلتفرم.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {visible.map((s) => {
          const body = (
            <>
              <div className="flex items-start justify-between gap-3">
                <span className={s.href ? 'grid size-11 place-items-center rounded-[12px] bg-primary-soft text-link' : 'grid size-11 place-items-center rounded-[12px] bg-surface-2 text-muted'}>
                  <s.icon className="size-[22px]" aria-hidden />
                </span>
                {s.href ? <ChevronLeft className="mt-3 size-4 text-muted transition-transform group-hover:-translate-x-0.5" aria-hidden /> : <Badge tone="neutral" className="whitespace-nowrap">نقطه‌ی بازبینی {s.at}</Badge>}
              </div>
              <h2 className="mt-4 font-semibold text-text-strong">{s.title}</h2>
              <p className="mt-1 text-[14px] leading-7 text-muted">{s.description}</p>
            </>
          );
          return s.href ? (
            <Link key={s.title} href={s.href} className="group block rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
              <Card className="h-full p-5 transition-colors group-hover:border-border-strong">{body}</Card>
            </Link>
          ) : (
            <Card key={s.title} className="p-5 opacity-80" aria-disabled>{body}</Card>
          );
        })}
      </div>
    </div>
  );
}
