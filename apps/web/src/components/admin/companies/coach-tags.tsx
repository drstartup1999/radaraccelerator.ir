'use client';

import { canTagCoaches, type AdminEnrollmentDetail } from '@radar/contracts';
import { Alert, Avatar, Button, Checkbox, Dialog } from '@radar/ui';
import { Pencil, UserRoundPlus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, type ClientApiError } from '@/lib/client-api';
import { formatNumber } from '@/lib/format';

/**
 * The coaches tagged to one enrollment (D-05), and the dialog that changes them. Only coaches on the
 * program's own staff are offered (D-06); a company that is only registered, or has left the program,
 * cannot be tagged.
 */
export function CoachTags({ enrollment: e, canManage }: { enrollment: AdminEnrollmentDetail; canManage: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<string[]>(e.coaches.map((c) => c.id));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const taggable = canTagCoaches(e.level, e.subStatus);
  const programStaff = `/admin/programs/${e.programId}/setup?step=staff`;

  function start() {
    setChosen(e.coaches.map((c) => c.id));
    setError(null);
    setOpen(true);
  }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await api(`/admin/companies/enrollments/${e.id}/coaches`, { method: 'PUT', body: { coachIds: chosen, expectedUpdatedAt: e.updatedAt } });
      setOpen(false);
      router.refresh();
    } catch (err) {
      const x = err as ClientApiError & { code?: string };
      setError(x.status === 409 ? 'این شرکت همین حالا در جای دیگری تغییر کرد. صفحه را دوباره باز کنید و دوباره تلاش کنید.' : x.message);
    } finally {
      setBusy(false);
    }
  }

  // Coaches still tagged but no longer on the program's staff stay visible, so they can be removed.
  const options = [...e.coachCandidates, ...e.coaches.filter((c) => !e.coachCandidates.some((x) => x.id === c.id))];
  const unchanged = chosen.length === e.coaches.length && chosen.every((id) => e.coaches.some((c) => c.id === id));

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[15px] font-semibold">کوچ‌های تیم</h3>
        {canManage && taggable ? (
          <Button type="button" size="sm" variant="ghost" onClick={start}>
            {e.coaches.length ? <Pencil aria-hidden /> : <UserRoundPlus aria-hidden />}
            {e.coaches.length ? 'تغییر' : 'تگ کردن کوچ'}
          </Button>
        ) : null}
      </div>
      {e.coaches.length ? (
        <ul className="mt-3 flex flex-wrap gap-2">
          {e.coaches.map((c) => (
            <li key={c.id} className="inline-flex items-center gap-2 rounded-full border border-border bg-surface py-1 ps-1 pe-3 text-sm text-text-strong">
              <Avatar name={c.fullName} size={26} />
              {c.fullName}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-muted">
          {taggable ? 'هنوز کوچی به این تیم تگ نشده است.' : 'کوچ فقط به شرکت متقاضی یا شرکت‌کننده‌ی فعال تگ می‌شود.'}
        </p>
      )}
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={`کوچ‌های تیم در «${e.programTitle}»`}
        footer={
          options.length ? (
            <>
              <Button variant="ghost" onClick={() => setOpen(false)}>انصراف</Button>
              <Button loading={busy} disabled={unchanged} onClick={save}>ذخیره</Button>
            </>
          ) : (
            <Button variant="secondary" onClick={() => setOpen(false)}>بستن</Button>
          )
        }
      >
        {options.length ? (
          <>
            <p className="text-sm text-muted">
              کوچ‌های این برنامه ({formatNumber(e.coachCandidates.length)} نفر). یک تیم می‌تواند چند کوچ داشته باشد و هر کوچ چند تیم. با برداشتن تگ، سابقه‌اش می‌ماند.
            </p>
            <fieldset className="mt-3 divide-y divide-border rounded-card border border-border">
              <legend className="sr-only">کوچ‌ها</legend>
              {options.map((c) => {
                const onStaff = e.coachCandidates.some((x) => x.id === c.id);
                return (
                  <div key={c.id} className="flex items-center justify-between gap-3 px-3">
                    <Checkbox
                      label={c.fullName}
                      checked={chosen.includes(c.id)}
                      disabled={!onStaff && !chosen.includes(c.id)}
                      onChange={() => setChosen(chosen.includes(c.id) ? chosen.filter((x) => x !== c.id) : [...chosen, c.id])}
                      className="flex-1"
                    />
                    {!onStaff ? <span className="text-xs text-muted">دیگر در کادر برنامه نیست</span> : null}
                  </div>
                );
              })}
            </fieldset>
            {error ? <Alert tone="danger" className="mt-4" title={error} /> : null}
          </>
        ) : (
          <p className="text-[15px]">
            این برنامه هنوز کوچی ندارد. اول در{' '}
            <Link href={programStaff} className="font-medium text-link hover:underline">کادر برنامه</Link>
            {' '}کوچ اضافه کنید.
          </p>
        )}
      </Dialog>
    </div>
  );
}
