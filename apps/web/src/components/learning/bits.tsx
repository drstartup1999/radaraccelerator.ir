import { COURSE_PROGRESS_LABELS, COURSE_STATUS_LABELS, FILE_KIND_LABELS, type CourseProgressStatus, type CourseStatus, type FileKind } from '@radar/contracts';
import { Badge, cn } from '@radar/ui';
import { FileSpreadsheet, FileText, Film, Image as ImageIcon, Presentation, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { formatBytes, toPersianDigits } from '@/lib/format';

export const n = (v: number) => toPersianDigits(String(v));

export const KIND_ICONS: Record<FileKind, LucideIcon> = { pdf: FileText, image: ImageIcon, word: FileText, excel: FileSpreadsheet, powerpoint: Presentation, video: Film };
const SHORT: Record<FileKind, string> = { pdf: 'PDF', image: 'تصویر', word: 'Word', excel: 'Excel', powerpoint: 'PowerPoint', video: 'ویدئو' };

export function KindIcon({ kind, className }: { kind: FileKind; className?: string }) {
  const Icon = KIND_ICONS[kind];
  return (
    <span className={cn('grid size-10 shrink-0 place-items-center rounded-[12px] bg-primary-soft text-link', kind === 'video' && 'bg-surface-2 text-text-strong', className)} title={FILE_KIND_LABELS[kind]}>
      <Icon className="size-5" aria-hidden />
    </span>
  );
}

export const fileLine = (kind: FileKind, size: number) => `${SHORT[kind]} · ${formatBytes(size)}`;

export const minutesText = (m: number) => (m >= 60 ? `${n(Math.floor(m / 60))} ساعت${m % 60 ? ` و ${n(m % 60)} دقیقه` : ''}` : `${n(m)} دقیقه`);

const STATUS_TONE: Record<CourseStatus, 'success' | 'neutral' | 'warning'> = { published: 'success', draft: 'warning', archived: 'neutral' };
export function CourseStatusBadge({ status }: { status: CourseStatus }) {
  return <Badge tone={STATUS_TONE[status]} dot>{COURSE_STATUS_LABELS[status]}</Badge>;
}

const PROGRESS_TONE: Record<CourseProgressStatus, 'success' | 'primary' | 'neutral'> = { completed: 'success', in_progress: 'primary', not_started: 'neutral' };
export function ProgressBadge({ status }: { status: CourseProgressStatus }) {
  return <Badge tone={PROGRESS_TONE[status]} dot>{COURSE_PROGRESS_LABELS[status]}</Badge>;
}

/** Thin progress line with its numbers as text (colour is never the only signal). */
export function LessonMeter({ done, total, className }: { done: number; total: number; className?: string }) {
  const v = total ? Math.round((Math.min(done, total) / total) * 100) : 0;
  return (
    <div className={className}>
      <div className="flex items-center justify-between gap-2 text-[13px] text-muted">
        <span>{`${n(done)} از ${n(total)} درس`}</span>
        <span className="tabular font-semibold text-text-strong">{`${v.toLocaleString('fa-IR')}٪`}</span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-label="پیشرفت دوره" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-primary" style={{ width: `${v}%` }} />
      </div>
    </div>
  );
}

/** Admin › Programs & activities: programs, courses and the educational library side by side. */
export function AdminProgramsTabs({ active }: { active: 'programs' | 'courses' | 'library' | 'calendar' }) {
  const tabs = [
    { key: 'programs', label: 'برنامه‌ها', href: '/admin/programs' },
    { key: 'courses', label: 'دوره‌های آموزشی', href: '/admin/programs/learning' },
    { key: 'library', label: 'کتابخانه‌ی منابع', href: '/admin/programs/library' },
    { key: 'calendar', label: 'تقویم', href: '/admin/programs/calendar' },
  ] as const;
  return (
    <nav aria-label="بخش‌های برنامه‌ها و فعالیت‌ها" className="flex gap-1 overflow-x-auto border-b border-border">
      {tabs.map((t) => (
        <Link key={t.key} href={t.href} aria-current={active === t.key ? 'page' : undefined} className={cn('-mb-px flex h-11 shrink-0 items-center border-b-2 px-3 text-[14.5px] transition-colors', active === t.key ? 'border-primary font-semibold text-text-strong' : 'border-transparent text-muted hover:text-text')}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

/** Company › Program & Learning: roadmap and courses, and the learning resources. */
export function CompanyProgramTabs({ active, resources }: { active: 'program' | 'resources'; resources?: number }) {
  const tabs = [
    { key: 'program', label: 'نقشه‌ی راه و دوره‌ها', href: '/workspace/program' },
    { key: 'resources', label: 'منابع آموزشی', href: '/workspace/program/resources' },
  ] as const;
  return (
    <nav aria-label="بخش‌های برنامه و آموزش" className="flex gap-1 overflow-x-auto border-b border-border">
      {tabs.map((t) => (
        <Link key={t.key} href={t.href} aria-current={active === t.key ? 'page' : undefined} className={cn('-mb-px flex h-11 shrink-0 items-center gap-2 border-b-2 px-3 text-[14.5px] transition-colors', active === t.key ? 'border-primary font-semibold text-text-strong' : 'border-transparent text-muted hover:text-text')}>
          {t.label}
          {t.key === 'resources' && resources ? <span className="rounded-full bg-surface-2 px-2 text-xs text-muted tabular">{n(resources)}</span> : null}
        </Link>
      ))}
    </nav>
  );
}
