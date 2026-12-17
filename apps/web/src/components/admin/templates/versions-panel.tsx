import type { FormTemplateDetail } from '@radar/contracts';
import { Card, StatePanel } from '@radar/ui';
import { ChevronLeft, History } from 'lucide-react';
import Link from 'next/link';
import { formatJalaliDateTime, formatNumber } from '@/lib/format';
import { versionHref } from './bits';

/** Published versions, newest first. Each is frozen; activities point at one of them. */
export function VersionsPanel({ template: t }: { template: FormTemplateDetail }) {
  if (!t.versions.length) {
    return (
      <Card>
        <StatePanel icon={<History aria-hidden />} title="هنوز نسخه‌ای منتشر نشده است" description="وقتی فرم آماده شد، «انتشار نسخه» آن را ثابت می‌کند تا برنامه‌ها بتوانند به کارش ببرند." />
      </Card>
    );
  }
  return (
    <Card className="overflow-hidden p-0">
      <p className="border-b border-border px-5 py-3 text-[13px] leading-6 text-muted">
        هر نسخه پس از انتشار ثابت می‌ماند. ویرایش پیش‌نویس فقط نسخه‌ی بعدی را می‌سازد و پاسخ‌ها و ارزیابی‌های گذشته دست نمی‌خورند.
      </p>
      <ol className="divide-y divide-border">
        {t.versions.map((v, i) => (
          <li key={v.id}>
            <Link href={versionHref(t.id, v.number)} className="group flex items-start gap-4 px-5 py-4 hover:bg-surface-2/60">
              <span className="tabular grid size-10 shrink-0 place-items-center rounded-[12px] bg-primary-soft text-[15px] font-semibold text-link">{formatNumber(v.number)}</span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-text-strong">نسخه‌ی {formatNumber(v.number)}</span>
                  {i === 0 ? <span className="rounded-full bg-success-soft px-2 py-0.5 text-xs text-success">جاری</span> : null}
                </span>
                <span className="mt-0.5 block text-xs text-muted">
                  {formatJalaliDateTime(new Date(v.publishedAt))}
                  {v.publishedBy ? `، ${v.publishedBy.fullName}` : ''}، {formatNumber(v.fieldCount)} پرسش
                </span>
                {v.note ? <span className="mt-1.5 block text-sm leading-6 text-text">{v.note}</span> : null}
              </span>
              <ChevronLeft className="mt-3 size-4 shrink-0 text-muted transition-transform group-hover:-translate-x-0.5" aria-hidden />
            </Link>
          </li>
        ))}
      </ol>
    </Card>
  );
}
