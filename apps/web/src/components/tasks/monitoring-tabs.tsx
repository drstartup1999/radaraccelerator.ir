import { cn } from '@radar/ui';
import Link from 'next/link';
import { coachMonitoringHref } from '@/components/coach/bits';
import { coachLearningHref, coachReportsHref, coachTasksHref } from './paths';

/** Coach › one company in Monitoring & Progress: roadmap, tasks, reports and learning side by side (Coach spec §3.4). */
export function MonitoringTabs({ companyId, active, awaiting, reportsAwaiting }: { companyId: string; active: 'roadmap' | 'tasks' | 'reports' | 'learning'; awaiting?: number; reportsAwaiting?: number }) {
  const tabs = [
    { key: 'roadmap', label: 'نقشه‌ی راه', href: coachMonitoringHref(companyId) },
    { key: 'tasks', label: 'وظایف', href: coachTasksHref(companyId) },
    { key: 'reports', label: 'گزارش‌ها', href: coachReportsHref(companyId) },
    { key: 'learning', label: 'آموزش', href: coachLearningHref(companyId) },
  ] as const;
  return (
    <nav aria-label="بخش‌های پایش شرکت" className="flex gap-1 overflow-x-auto border-b border-border">
      {tabs.map((t) => (
        <Link key={t.key} href={t.href} aria-current={active === t.key ? 'page' : undefined} className={cn('-mb-px flex h-11 shrink-0 items-center gap-2 border-b-2 px-3 text-[14.5px] transition-colors', active === t.key ? 'border-primary font-semibold text-text-strong' : 'border-transparent text-muted hover:text-text')}>
          {t.label}
          {t.key === 'tasks' && awaiting ? <span className="rounded-full bg-primary px-2 text-xs text-black tabular">{awaiting.toLocaleString('fa-IR')}</span> : null}
          {t.key === 'reports' && reportsAwaiting ? <span className="rounded-full bg-primary px-2 text-xs text-black tabular">{reportsAwaiting.toLocaleString('fa-IR')}</span> : null}
        </Link>
      ))}
    </nav>
  );
}
