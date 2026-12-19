import type { AnnouncementView } from '@radar/contracts';
import { Alert, Card, StatePanel } from '@radar/ui';
import { Megaphone } from 'lucide-react';
import { Failed } from '@/components/finance/bits';
import { CommunicationTabs } from '@/components/mentorship/tabs';
import { GatePage } from '@/components/workspace/gate-page';
import { companyNextStep, requireModule } from '@/components/workspace/workspace-route';
import { formatJalaliDateTime, formatNumber } from '@/lib/format';
import { getAdminAnnouncements, getCompanyAnnouncements } from '@/lib/server-api';
import { SupportHeader } from './admin-pages';
import { AnnouncementForm } from './announcement-form';

/** Announcements from the accelerator team (Company §13.5 G; 7.4c, P-71). */

function Item({ a, meta, top = false }: { a: AnnouncementView; meta: string; top?: boolean }) {
  // Under a page title with no section heading the item title is the next level down (h2), so headings never skip a level.
  const H = top ? 'h2' : 'h3';
  return (
    <li>
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <H className="text-base font-semibold text-text-strong">{a.title}</H>
          <span className="text-[13px] text-muted">{formatJalaliDateTime(new Date(a.createdAt))}</span>
        </div>
        <div className="mt-0.5 text-[13px] text-muted">{meta}</div>
        <p className="mt-3 whitespace-pre-line text-[15px] leading-8">{a.body}</p>
      </Card>
    </li>
  );
}

export async function AdminAnnouncementsPage() {
  await requireModule('admin', 'admin.support');
  const v = await getAdminAnnouncements().catch(() => null);
  return (
    <div className="space-y-6">
      <SupportHeader title="اطلاعیه‌ها" lead="پیام رسمی تیم شتاب‌دهنده به شرکت‌های در حال اجرای برنامه. هر اطلاعیه یک بار فرستاده می‌شود، به همه‌ی اعضای آن شرکت‌ها اعلان می‌دهد و در بخش «اطلاعیه‌ها»ی آن‌ها می‌ماند." current="announcements" />
      {!v ? <Failed what="اطلاعیه‌ها" /> : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_420px]">
          <section className="min-w-0 space-y-3" aria-labelledby="an-sent">
            <h2 id="an-sent" className="text-lg font-semibold">فرستاده‌شده</h2>
            {v.items.length ? (
              <ul className="space-y-4" aria-label="اطلاعیه‌های فرستاده‌شده">
                {v.items.map((a) => <Item key={a.id} a={a} meta={`${a.program ?? 'همه‌ی برنامه‌ها'} · ${formatNumber(a.companies)} شرکت، ${formatNumber(a.people)} نفر · ${a.createdBy}`} />)}
              </ul>
            ) : (
              <Card className="p-0"><StatePanel className="py-14" icon={<Megaphone aria-hidden />} title="هنوز اطلاعیه‌ای فرستاده نشده است" description="خبرها و پیام‌های مهم برنامه را از این‌جا به شرکت‌ها بفرستید." /></Card>
            )}
          </section>
          <aside className="min-w-0 space-y-3" aria-labelledby="an-new">
            <h2 id="an-new" className="text-lg font-semibold">اطلاعیه‌ی تازه</h2>
            {v.canManage ? <AnnouncementForm programs={v.programs} all={v.allParticipants} /> : <Alert tone="info" title="فقط مشاهده">فرستادن اطلاعیه مجوز «پشتیبانی و ارتباطات — مدیریت» می‌خواهد.</Alert>}
          </aside>
        </div>
      )}
    </div>
  );
}

export async function CompanyAnnouncementsPage() {
  const { item } = await requireModule('company', 'company.communication', ['active', 'limited', 'locked', 'archived']);
  if (item.state === 'locked') return <GatePage item={item} next={await companyNextStep()} />;
  const v = await getCompanyAnnouncements().catch(() => null);
  return (
    <div className="space-y-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold md:text-[28px]">ارتباطات و منتورینگ</h1>
        <p className="mt-1 max-w-3xl text-muted">اطلاعیه‌ها و پیام‌های رسمی تیم شتاب‌دهنده برای شرکت شما.</p>
      </div>
      <CommunicationTabs active="announcements" mentors={item.state === 'active'} />
      {!v ? <Failed what="اطلاعیه‌ها" /> : v.items.length ? (
        <ul className="space-y-4" aria-label="اطلاعیه‌ها">
          {v.items.map((a) => <Item key={a.id} a={a} top meta={`${a.program ?? 'همه‌ی برنامه‌ها'} · ${a.createdBy}`} />)}
        </ul>
      ) : (
        <Card className="p-0"><StatePanel className="py-14" icon={<Megaphone aria-hidden />} title="هنوز اطلاعیه‌ای نرسیده است" description="پیام‌ها و خبرهای مهم برنامه این‌جا و در زنگوله‌ی بالای صفحه دیده می‌شوند." /></Card>
      )}
    </div>
  );
}
