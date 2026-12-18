'use client';

import type { ProgramProjectEvaluationsView } from '@radar/contracts';
import { Alert, Badge, Button, buttonVariants, Card, Field, Select } from '@radar/ui';
import { FileWarning, Users } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, type ClientApiError } from '@/lib/client-api';
import { toPersianDigits } from '@/lib/format';

const n = (v: number) => toPersianDigits(String(v));

/** Admin › program: the project evaluation form (Council §3.3 "defined by the admin"). Requests keep the version they were made with. */
export function ProjectFormPicker({ view }: { view: ProgramProjectEvaluationsView }) {
  const router = useRouter();
  const current = view.form?.versionId ?? '';
  const [value, setValue] = useState(current);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const outdated = view.form && view.form.latestVersionId !== view.form.versionId;

  const save = async (versionId: string) => {
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      await api(`/admin/programs/${view.programId}/evaluations/form`, { method: 'PUT', body: { formVersionId: versionId || null } });
      setSaved(true);
      router.refresh();
    } catch (e) {
      setError((e as ClientApiError).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="p-5 md:p-6">
      <h2 className="text-lg font-semibold">فرم ارزیابی پروژه</h2>
      <p className="mt-1 text-sm leading-7 text-muted">معیارها و وزن‌ها را در فرم‌ساز با کاربرد «ارزیابی پروژه» بسازید. درخواست‌های تازه با نسخه‌ی انتخاب‌شده ارزیابی می‌شوند و درخواست‌های قبلی نسخه‌ی خودشان را نگه می‌دارند.</p>
      {view.form ? (
        <div className="mt-4 flex flex-wrap items-center gap-2 text-[14.5px]">
          <span className="font-medium text-text-strong">{view.form.templateName}</span>
          <Badge tone="neutral">نسخه‌ی {n(view.form.number)}</Badge>
          <Badge tone="primary">{n(view.form.criteria)} معیار امتیازدار</Badge>
          {outdated ? <Badge tone="warning" dot>نسخه‌ی {n(view.form.latestNumber)} منتشر شده</Badge> : null}
        </div>
      ) : (
        <Alert tone="warning" className="mt-4" icon={<FileWarning aria-hidden />} title="فرم تعیین نشده است">تا فرم تعیین نشود، کوچ‌ها نمی‌توانند از شورا ارزیابی بخواهند.</Alert>
      )}
      {view.councilMembers === 0 ? (
        <Alert tone="warning" className="mt-3" icon={<Users aria-hidden />} title="این برنامه عضو شورا ندارد">اعضای شورای راهبردی را در کادر برنامه اضافه کنید.</Alert>
      ) : (
        <p className="mt-3 text-[13.5px] text-muted">{n(view.councilMembers)} عضو شورا در این برنامه ارزیابی می‌کنند.</p>
      )}
      {view.editable ? (
        view.choices.length ? (
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
            <Field id="pe-form" label="فرم" className="flex-1">
              <Select id="pe-form" value={value} onChange={(e) => setValue(e.target.value)}>
                <option value="">بدون فرم</option>
                {view.choices.map((c) => (
                  <option key={c.latest.versionId} value={c.latest.versionId}>{c.name} (نسخه‌ی {n(c.latest.number)}، {n(c.latest.criteria)} معیار)</option>
                ))}
                {view.form && !view.choices.some((c) => c.latest.versionId === current) ? <option value={current}>{view.form.templateName} (نسخه‌ی {n(view.form.number)}، فعلی)</option> : null}
              </Select>
            </Field>
            <Button onClick={() => save(value)} loading={busy} disabled={value === current}>ذخیره</Button>
            {outdated ? <Button variant="secondary" onClick={() => save(view.form!.latestVersionId)} disabled={busy}>به‌روزرسانی به نسخه‌ی تازه</Button> : null}
          </div>
        ) : (
          <div className="mt-5 flex flex-col gap-3 rounded-control border border-dashed border-border p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted">هنوز فرم منتشرشده‌ای با کاربرد «ارزیابی پروژه» نیست.</p>
            <Link href="/admin/reports/templates" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>کتابخانه‌ی قالب‌ها</Link>
          </div>
        )
      ) : null}
      {error ? <Alert tone="danger" className="mt-3" title="ذخیره نشد">{error}</Alert> : null}
      {saved && !error ? <p role="status" className="mt-3 text-[13.5px] text-success">ذخیره شد.</p> : null}
    </Card>
  );
}
