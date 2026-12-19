'use client';

import { BACKUP_LIMITS, RESTORE_CONFIRM_PHRASE, type BackupCenterView, type BackupRunView, type BackupSettings, type RestoreRunView } from '@radar/contracts';
import { Alert, Button, buttonVariants, Card, Dialog, Field, Input, Select, Switch, Textarea } from '@radar/ui';
import { DatabaseBackup, History, LoaderCircle, Save, TriangleAlert } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, type ClientApiError } from '@/lib/client-api';
import { formatJalaliDateTime, toPersianDigits } from '@/lib/format';

function useSubmit() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function run<T>(fn: () => Promise<T>): Promise<T | null> {
    setBusy(true);
    setErrors({});
    setError('');
    try {
      return await fn();
    } catch (x) {
      const e = x as ClientApiError;
      setErrors(e.fields ?? {});
      setError(e.message);
      return null;
    } finally {
      setBusy(false);
    }
  }
  return { errors, error, busy, run, setError };
}

const Spin = () => <LoaderCircle className="animate-spin" aria-hidden />;

/** Manual backup: database dump and a copy of every stored file. */
export function BackupNow({ disabled }: { disabled: boolean }) {
  const router = useRouter();
  const [note, setNote] = useState('');
  const [result, setResult] = useState<BackupRunView | null>(null);
  const { error, busy, run } = useSubmit();
  return (
    <Card className="space-y-4 p-5 md:p-6">
      <div>
        <h2 className="text-lg font-semibold">پشتیبان‌گیری الان</h2>
        <p className="mt-1 text-sm leading-7 text-muted">همه‌ی داده‌های پایگاه داده و همه‌ی فایل‌های بارگذاری‌شده با حفظ ارتباط‌ها در یک نسخه ذخیره می‌شوند. بسته به حجم داده چند ثانیه تا چند دقیقه طول می‌کشد.</p>
      </div>
      {error ? <Alert tone="danger" title={error} /> : null}
      {result ? (
        result.status === 'succeeded'
          ? <Alert tone="success" title="نسخه‌ی پشتیبان ساخته شد" />
          : <Alert tone="danger" title="پشتیبان‌گیری ناموفق بود">{result.error}</Alert>
      ) : null}
      <Field id="bk-note" label="توضیح" optional hint="مثلاً «پیش از تغییر تنظیمات برنامه‌ی پاییز».">
        <Input id="bk-note" value={note} maxLength={BACKUP_LIMITS.noteMax} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <div className="flex justify-end">
        <Button
          disabled={busy || disabled}
          aria-busy={busy}
          onClick={async () => {
            setResult(null);
            const r = await run(() => api<BackupCenterView>('/admin/backup/runs', { method: 'POST', body: { note } }));
            if (r) {
              setResult(r.runs[0] ?? null);
              setNote('');
              router.refresh();
            }
          }}
        >
          {busy ? <Spin /> : <DatabaseBackup aria-hidden />} {busy ? 'در حال پشتیبان‌گیری…' : 'پشتیبان‌گیری'}
        </Button>
      </div>
    </Card>
  );
}

const HOURS = Array.from({ length: 24 }, (_, h) => h);

/** Daily schedule (Tehran time) and how many successful backups to keep. */
export function ScheduleForm({ initial }: { initial: BackupSettings }) {
  const router = useRouter();
  const [s, setS] = useState(initial);
  const [saved, setSaved] = useState(false);
  const { errors, error, busy, run } = useSubmit();
  const set = (p: Partial<BackupSettings>) => {
    setS((x) => ({ ...x, ...p }));
    setSaved(false);
  };
  return (
    <Card className="space-y-4 p-5 md:p-6">
      <div>
        <h2 className="text-lg font-semibold">زمان‌بندی و نگه‌داری</h2>
        <p className="mt-1 text-sm leading-7 text-muted">پشتیبان خودکار هر روز یک بار در ساعت انتخاب‌شده (به وقت تهران) گرفته می‌شود. نسخه‌های قدیمی‌تر از تعداد نگه‌داری پاک می‌شوند؛ سابقه‌شان می‌ماند.</p>
      </div>
      {error ? <Alert tone="danger" title={error} /> : null}
      {saved ? <Alert tone="success" title="زمان‌بندی ذخیره شد" /> : null}
      <Switch label="پشتیبان‌گیری خودکار روزانه" checked={s.enabled} onChange={(e) => set({ enabled: e.target.checked })} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="bk-hour" label="ساعت اجرا" error={errors.hour}>
          <Select id="bk-hour" value={String(s.hour)} disabled={!s.enabled} onChange={(e) => set({ hour: Number(e.target.value) })}>
            {HOURS.map((h) => <option key={h} value={h}>{toPersianDigits(`${String(h).padStart(2, '0')}:۰۰`)}</option>)}
          </Select>
        </Field>
        <Field id="bk-keep" label="تعداد نسخه‌های نگه‌داشته" error={errors.keep} hint={`بین ${BACKUP_LIMITS.keepMin.toLocaleString('fa-IR')} و ${BACKUP_LIMITS.keepMax.toLocaleString('fa-IR')}.`}>
          <Input id="bk-keep" type="number" inputMode="numeric" min={BACKUP_LIMITS.keepMin} max={BACKUP_LIMITS.keepMax} value={s.keep} onChange={(e) => set({ keep: Number(e.target.value) })} />
        </Field>
      </div>
      <div className="flex justify-end">
        <Button
          variant="secondary"
          disabled={busy}
          aria-busy={busy}
          onClick={async () => {
            if (await run(() => api<BackupCenterView>('/admin/backup/settings', { method: 'PUT', body: s }))) {
              setSaved(true);
              router.refresh();
            }
          }}
        >
          {busy ? <Spin /> : <Save aria-hidden />} ذخیره
        </Button>
      </div>
    </Card>
  );
}

/** Restore from one backup, after a clear warning, a reason and the confirmation word. */
export function RestoreButton({ run: b, disabled }: { run: BackupRunView; disabled: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [confirm, setConfirm] = useState('');
  const [done, setDone] = useState<RestoreRunView | null>(null);
  const { errors, error, busy, run } = useSubmit();
  const when = formatJalaliDateTime(new Date(b.startedAt));
  return (
    <>
      <Button size="sm" variant="secondary" disabled={disabled} onClick={() => { setOpen(true); setDone(null); setConfirm(''); }} aria-label={`بازیابی نسخه‌ی ${when}`}>
        <History aria-hidden /> بازیابی
      </Button>
      <Dialog
        open={open}
        onClose={() => !busy && setOpen(false)}
        title={done ? (done.status === 'succeeded' ? 'بازیابی انجام شد' : 'بازیابی انجام نشد') : `بازیابی نسخه‌ی ${when}`}
        className="w-[min(620px,calc(100vw-32px))]"
        footer={
          done ? (
            done.status === 'succeeded'
              ? <a href="/login" className={buttonVariants()}>ورود دوباره</a>
              : <Button variant="secondary" onClick={() => { setOpen(false); router.refresh(); }}>بستن</Button>
          ) : (
            <>
              <Button variant="ghost" onClick={() => setOpen(false)} disabled={busy}>انصراف</Button>
              <Button
                variant="destructive"
                disabled={busy || confirm.trim() !== RESTORE_CONFIRM_PHRASE || note.trim().length < 5}
                aria-busy={busy}
                onClick={async () => {
                  const r = await run(() => api<RestoreRunView>(`/admin/backup/runs/${b.id}/restore`, { method: 'POST', body: { confirm, note } }));
                  if (r) setDone(r);
                }}
              >
                {busy ? <Spin /> : <History aria-hidden />} {busy ? 'در حال بازیابی…' : 'بازیابی کن'}
              </Button>
            </>
          )
        }
      >
        {done ? (
          done.status === 'succeeded'
            ? <p className="text-text">{`داده‌ها به وضعیت ${when} برگشت. ${done.filesRestored ? `${done.filesRestored.toLocaleString('fa-IR')} فایلِ گم‌شده هم برگردانده شد. ` : ''}پیش از بازیابی یک نسخه‌ی ایمنی از وضعیت قبلی گرفته شد. چون ورودها هم به همان زمان برگشته‌اند، دوباره وارد شوید.`}</p>
            : <Alert tone="danger" title="هیچ داده‌ای تغییر نکرد">{done.error}</Alert>
        ) : (
          <div className="space-y-4">
            <Alert tone="warning" icon={<TriangleAlert aria-hidden />} title="همه‌ی داده‌ها به وضعیت این نسخه برمی‌گردند">
              هر چه پس از این زمان ثبت شده (ثبت‌نام‌ها، فرم‌ها، پرداخت‌ها، پیام‌ها و…) از پایگاه داده برداشته می‌شود. پیش از بازیابی، خودکار یک نسخه‌ی ایمنی از وضعیت فعلی گرفته می‌شود تا در صورت نیاز برگردید. تاریخچه‌ی فعالیت دست نمی‌خورد. در طول بازیابی سامانه برای همه از دسترس خارج می‌شود.
            </Alert>
            {error ? <Alert tone="danger" title={error} /> : null}
            <Field id={`rs-note-${b.id}`} label="دلیل بازیابی" required error={errors.note}>
              <Textarea id={`rs-note-${b.id}`} rows={2} value={note} maxLength={BACKUP_LIMITS.noteMax} onChange={(e) => setNote(e.target.value)} />
            </Field>
            <Field id={`rs-confirm-${b.id}`} label={`برای تأیید، واژه‌ی «${RESTORE_CONFIRM_PHRASE}» را بنویسید`} required error={errors.confirm}>
              <Input id={`rs-confirm-${b.id}`} value={confirm} autoComplete="off" onChange={(e) => setConfirm(e.target.value)} />
            </Field>
          </div>
        )}
      </Dialog>
    </>
  );
}
