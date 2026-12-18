import type { Metadata } from 'next';
import { BackLink } from '@/components/admin/users/bits';
import { Card } from '@radar/ui';
import { TypesManager } from '@/components/calendar/types-manager';
import { CALENDAR_HOME } from '@/components/calendar/paths';
import { requireModule } from '@/components/workspace/workspace-route';
import { getCalendar, getEventTypes } from '@/lib/server-api';
import { today } from '@/components/calendar/dates';

export const metadata: Metadata = { title: 'نوع‌های رویداد' };

/** Admin › Calendar › event types (calendar spec §7.5 «manage event categories and types»). */
export default async function EventTypesPage() {
  await requireModule('admin', 'admin.programs');
  const d = today();
  const [types, view] = await Promise.all([getEventTypes().catch(() => null), getCalendar('/admin/calendar', { from: d, to: d, tasks: '0' }).catch(() => null)]);
  return (
    <div className="space-y-6">
      <BackLink href={CALENDAR_HOME.admin}>تقویم</BackLink>
      <div>
        <h1 className="text-2xl font-bold md:text-[28px]">نوع‌های رویداد</h1>
        <p className="mt-1 max-w-3xl text-muted">نوع‌های اصلی از مشخصات تقویم آمده‌اند و فقط نام و رنگشان تغییر می‌کند؛ نوع‌های تازه را می‌توانید بایگانی کنید تا در رویدادهای جدید پیشنهاد نشوند.</p>
      </div>
      {types ? <TypesManager initial={types} editable={!!view?.canManageTypes} /> : <Card role="alert" className="px-6 py-14 text-center"><div className="font-semibold text-text-strong">نوع‌ها بارگذاری نشد</div></Card>}
    </div>
  );
}
