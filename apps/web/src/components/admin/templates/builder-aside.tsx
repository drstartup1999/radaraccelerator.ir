'use client';

import { allFields, scoreFields, type FormDefinition, type FormTemplateDetail } from '@radar/contracts';
import { Card, Select } from '@radar/ui';
import type { Dispatch, SetStateAction } from 'react';
import { formatJalaliDateTime, formatNumber, toPersianDigits } from '@/lib/format';
import type { BuilderTab, Issues } from './builder';

const MAX_OPTIONS = [3, 4, 5, 7, 10, 100];

/** Structure at a glance, the scoring scale and how much each criterion weighs. */
export function BuilderAside({
  def,
  setDef,
  issues,
  editable,
  template,
  onTab,
}: {
  def: FormDefinition;
  setDef: Dispatch<SetStateAction<FormDefinition>>;
  issues: Issues;
  editable: boolean;
  template: FormTemplateDetail;
  onTab: (t: BuilderTab) => void;
}) {
  const fields = allFields(def);
  const criteria = scoreFields(def);
  const totalWeight = criteria.reduce((s, f) => s + (f.weight && f.weight > 0 ? f.weight : 0), 0);
  const issueCount = Object.keys(issues).length;
  const latest = template.versions[0];
  const stats = [
    { label: 'بخش', value: def.sections.length },
    { label: 'پرسش', value: fields.length },
    { label: 'الزامی', value: fields.filter((f) => f.required).length },
  ];

  return (
    <aside className="min-w-0 space-y-4 lg:sticky lg:top-20 lg:self-start" aria-label="خلاصه‌ی فرم">
      <Card className="p-4">
        <h2 className="text-sm font-semibold text-text-strong">ساختار</h2>
        <dl className="mt-3 grid grid-cols-3 gap-2">
          {stats.map((s) => (
            <div key={s.label} className="rounded-control bg-surface-2/60 px-3 py-2.5">
              <dt className="text-xs text-muted">{s.label}</dt>
              <dd className="tabular mt-0.5 text-lg font-semibold text-text-strong">{formatNumber(s.value)}</dd>
            </div>
          ))}
        </dl>
        {issueCount ? (
          <p className="mt-3 text-[13px] text-warning">{formatNumber(issueCount)} ایراد باید برطرف شود تا پیش‌نویس ذخیره شود.</p>
        ) : null}
      </Card>

      <Card className="p-4">
        <h2 className="text-sm font-semibold text-text-strong">امتیازدهی</h2>
        <p className="mt-1 text-[13px] leading-6 text-muted">هر معیار امتیازی روی این مقیاس سنجیده می‌شود و نتیجه، میانگین وزنی معیارهاست.</p>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-xs text-muted">از</span>
            <Select aria-label="کمینه‌ی مقیاس" value={String(def.scoring.min)} onChange={(e) => setDef((d) => ({ ...d, scoring: { ...d.scoring, min: Number(e.target.value) } }))} disabled={!editable}>
              {[0, 1].map((v) => <option key={v} value={v}>{toPersianDigits(String(v))}</option>)}
            </Select>
          </label>
          <label className="space-y-1">
            <span className="text-xs text-muted">تا</span>
            <Select aria-label="بیشینه‌ی مقیاس" value={String(def.scoring.max)} onChange={(e) => setDef((d) => ({ ...d, scoring: { ...d.scoring, max: Number(e.target.value) } }))} disabled={!editable}>
              {(MAX_OPTIONS.includes(def.scoring.max) ? MAX_OPTIONS : [...MAX_OPTIONS, def.scoring.max]).map((v) => <option key={v} value={v}>{toPersianDigits(String(v))}</option>)}
            </Select>
          </label>
        </div>
        {criteria.length ? (
          <ul className="mt-4 space-y-2.5" aria-label="سهم معیارها">
            {criteria.map((f) => {
              const share = totalWeight ? ((f.weight && f.weight > 0 ? f.weight : 0) / totalWeight) * 100 : 0;
              return (
                <li key={f.id}>
                  <div className="flex items-baseline justify-between gap-3 text-[13px]">
                    <span className="min-w-0 truncate text-text">{f.label || 'بی‌عنوان'}</span>
                    <span className="tabular shrink-0 text-muted">{formatNumber(Math.round(share))}٪</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
                    <div className="h-full rounded-full bg-primary" style={{ width: `${share}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-3 rounded-control bg-surface-2/60 px-3 py-2.5 text-[13px] leading-6 text-muted">
            این فرم معیار امتیازی ندارد. برای فرم ارزیابی، پرسش «معیار امتیازی» اضافه کنید.
          </p>
        )}
      </Card>

      <Card className="p-4">
        <h2 className="text-sm font-semibold text-text-strong">آخرین نسخه</h2>
        {latest ? (
          <p className="mt-1 text-[13px] leading-6 text-muted">
            نسخه‌ی {formatNumber(latest.number)}، {formatJalaliDateTime(new Date(latest.publishedAt))}
            {latest.publishedBy ? `، ${latest.publishedBy.fullName}` : ''}
          </p>
        ) : (
          <p className="mt-1 text-[13px] leading-6 text-muted">هنوز نسخه‌ای منتشر نشده است. تا انتشار، این قالب در برنامه‌ها قابل انتخاب نیست.</p>
        )}
        {template.versions.length ? (
          <button type="button" onClick={() => onTab('versions')} className="mt-2 min-h-11 text-sm font-medium text-link hover:underline">
            همه‌ی نسخه‌ها
          </button>
        ) : null}
      </Card>
    </aside>
  );
}
