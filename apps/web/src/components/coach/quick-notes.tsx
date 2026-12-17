'use client';

import { NOTE_MAX, type PersonalNote } from '@radar/contracts';
import { Button, Card, cn, Textarea } from '@radar/ui';
import { Check, NotebookPen, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { api, type ClientApiError } from '@/lib/client-api';
import { formatJalaliDate } from '@/lib/format';

const when = (iso: string) => formatJalaliDate(new Date(iso), { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

/** Personal quick notes on the coach dashboard (§3.1 D): short text, saved to the coach's own account. */
export function QuickNotes({ initial }: { initial: PersonalNote[] }) {
  const [notes, setNotes] = useState(initial);
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState<{ id: string; body: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [all, setAll] = useState(false);

  const run = async (fn: () => Promise<PersonalNote[]>) => {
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

  const add = async () => {
    if (!draft.trim()) return;
    if (await run(() => api<PersonalNote[]>('/coach/notes', { method: 'POST', body: { body: draft } }))) setDraft('');
  };
  const save = async () => {
    if (!editing?.body.trim()) return;
    if (await run(() => api<PersonalNote[]>(`/coach/notes/${editing.id}`, { method: 'PUT', body: { body: editing.body } }))) setEditing(null);
  };
  const shown = all ? notes : notes.slice(0, 5);

  return (
    <Card className="min-w-0">
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><NotebookPen className="size-5 text-muted" aria-hidden /> یادداشت‌های من</h2>
        <span className="text-xs text-muted">فقط خودتان می‌بینید</span>
      </div>
      <form
        className="space-y-2 px-5 pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          void add();
        }}
      >
        <label htmlFor="quick-note" className="sr-only">یادداشت تازه</label>
        <Textarea
          id="quick-note"
          rows={2}
          maxLength={NOTE_MAX}
          placeholder="یادآوری، ایده یا کاری که باید پیگیری شود…"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void add();
          }}
        />
        <div className="flex justify-end">
          <Button type="submit" size="sm" loading={busy && !editing} disabled={!draft.trim()}><Plus className="size-4" aria-hidden /> افزودن</Button>
        </div>
        {problem ? <p className="text-[13px] text-danger" role="alert">{problem}</p> : null}
      </form>
      {notes.length ? (
        <ul className="mt-3 divide-y divide-border border-t border-border" aria-label="یادداشت‌ها">
          {shown.map((n) => (
            <li key={n.id} className="px-5 py-3">
              {editing?.id === n.id ? (
                <div className="space-y-2">
                  <label htmlFor={`note-${n.id}`} className="sr-only">ویرایش یادداشت</label>
                  <Textarea id={`note-${n.id}`} rows={2} maxLength={NOTE_MAX} value={editing.body} onChange={(e) => setEditing({ id: n.id, body: e.target.value })} autoFocus />
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" size="sm" onClick={() => setEditing(null)} disabled={busy}><X className="size-4" aria-hidden /> انصراف</Button>
                    <Button size="sm" onClick={() => void save()} loading={busy}><Check className="size-4" aria-hidden /> ذخیره</Button>
                  </div>
                </div>
              ) : (
                <div className="group flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="whitespace-pre-line break-words text-[14.5px] leading-7 text-text-strong">{n.body}</p>
                    <p className="text-xs text-muted">{when(n.updatedAt)}</p>
                  </div>
                  <div className="flex shrink-0">
                    <button type="button" onClick={() => setEditing({ id: n.id, body: n.body })} aria-label="ویرایش یادداشت" className="grid size-9 place-items-center rounded-control text-muted hover:bg-surface-2 hover:text-text-strong"><Pencil className="size-4" aria-hidden /></button>
                    <button type="button" onClick={() => void run(() => api<PersonalNote[]>(`/coach/notes/${n.id}`, { method: 'DELETE' }))} aria-label="حذف یادداشت" className="grid size-9 place-items-center rounded-control text-muted hover:bg-surface-2 hover:text-danger"><Trash2 className="size-4" aria-hidden /></button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-5 pt-3 pb-5 text-sm text-muted">هنوز یادداشتی ننوشته‌اید.</p>
      )}
      {notes.length > 5 ? (
        <div className={cn('border-t border-border px-5 py-2.5')}>
          <Button variant="ghost" size="sm" onClick={() => setAll((v) => !v)}>{all ? 'نمایش کمتر' : `همه‌ی یادداشت‌ها (${notes.length.toLocaleString('fa-IR')})`}</Button>
        </div>
      ) : (
        <div className="pb-2" />
      )}
    </Card>
  );
}
