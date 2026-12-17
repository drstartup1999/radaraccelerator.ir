'use client';

import { NOTE_MAX, type CompanyNote } from '@radar/contracts';
import { Button, Card, Textarea } from '@radar/ui';
import { LockKeyhole, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { api, type ClientApiError } from '@/lib/client-api';
import { formatJalaliDate } from '@/lib/format';

const when = (iso: string) => formatJalaliDate(new Date(iso), { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Internal coach notes on a company (§3.2 C): shared by the coaches, never shown to the company. */
export function CompanyNotes({ companyId, initial }: { companyId: string; initial: CompanyNote[] }) {
  const [notes, setNotes] = useState(initial);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const run = async (fn: () => Promise<CompanyNote[]>) => {
    setBusy(true);
    setProblem(null);
    try {
      setNotes(await fn());
      return true;
    } catch (e) {
      setProblem((e as ClientApiError).message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="min-w-0">
      <div className="border-b border-border px-5 py-4">
        <h2 className="text-lg font-semibold">یادداشت‌های داخلی کوچ‌ها</h2>
        <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted"><LockKeyhole className="size-3.5" aria-hidden /> شرکت این یادداشت‌ها را نمی‌بیند.</p>
      </div>
      <form
        className="space-y-2 px-5 pt-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (draft.trim() && (await run(() => api<CompanyNote[]>(`/coach/companies/${companyId}/notes`, { method: 'POST', body: { body: draft } })))) setDraft('');
        }}
      >
        <label htmlFor="company-note" className="sr-only">یادداشت داخلی تازه</label>
        <Textarea id="company-note" rows={3} maxLength={NOTE_MAX} placeholder="برداشت از جلسه، مسئله‌ای که باید پیگیری شود، …" value={draft} onChange={(e) => setDraft(e.target.value)} />
        <div className="flex justify-end">
          <Button type="submit" size="sm" loading={busy} disabled={!draft.trim()}>ثبت یادداشت</Button>
        </div>
        {problem ? <p className="text-[13px] text-danger" role="alert">{problem}</p> : null}
      </form>
      {notes.length ? (
        <ul className="mt-3 divide-y divide-border border-t border-border" aria-label="یادداشت‌های داخلی">
          {notes.map((n) => (
            <li key={n.id} className="flex items-start gap-2 px-5 py-3.5">
              <div className="min-w-0 flex-1">
                <p className="whitespace-pre-line break-words text-[14.5px] leading-7 text-text-strong">{n.body}</p>
                <p className="mt-0.5 text-xs text-muted">{`${n.author?.fullName ?? 'کوچ'} · ${when(n.createdAt)}`}</p>
              </div>
              {n.mine ? (
                <button type="button" disabled={busy} onClick={() => void run(() => api<CompanyNote[]>(`/coach/companies/${companyId}/notes/${n.id}`, { method: 'DELETE' }))} aria-label="حذف یادداشت" className="grid size-9 shrink-0 place-items-center rounded-control text-muted hover:bg-surface-2 hover:text-danger">
                  <Trash2 className="size-4" aria-hidden />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-5 pt-3 pb-5 text-sm text-muted">هنوز یادداشتی برای این شرکت ثبت نشده است.</p>
      )}
      <div className="pb-2" />
    </Card>
  );
}
