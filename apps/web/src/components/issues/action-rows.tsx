'use client';

import { CORRECTIVE_OWNER_LABELS, ISSUE_LIMITS, type CoachIssuesView, type MeetingActionOwner } from '@radar/contracts';
import { Button, Field, Input, Select } from '@radar/ui';
import { Trash2 } from 'lucide-react';
import { JalaliDateField } from '@/components/admin/programs/jalali-date-field';

export type ActionRow = { key: string; title: string; owner: MeetingActionOwner; ownerUserId: string; dueOn: string };
export const blankAction = (): ActionRow => ({ key: Math.random().toString(36).slice(2), title: '', owner: 'company', ownerUserId: '', dueOn: '' });
export const actionBody = (x: ActionRow) => ({ title: x.title.trim(), owner: x.owner, ownerUserId: x.ownerUserId || null, dueOn: x.dueOn || null });
const fa = (n: number) => n.toLocaleString('fa-IR');

/** Corrective actions being written: what, who (company or team, optionally one person), by when. */
export function ActionRows({ rows, setRows, people, errors, prefix, removable = true }: { rows: ActionRow[]; setRows: (f: (xs: ActionRow[]) => ActionRow[]) => void; people: CoachIssuesView['people']; errors: Record<string, string>; prefix: string; removable?: boolean }) {
  const patch = (i: number, p: Partial<ActionRow>) => setRows((xs) => xs.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <ol className="space-y-3">
      {rows.map((x, i) => {
        const fe = (f: string) => errors[`actions.${i}.${f}`] ?? (rows.length === 1 ? errors[f] : undefined);
        const id = `${prefix}${i}`;
        return (
          <li key={x.key} className="rounded-card border border-border p-4">
            <div className="flex items-start gap-2">
              <Field id={`${id}-title`} label={rows.length > 1 ? `اقدام اصلاحی ${fa(i + 1)}` : 'اقدام اصلاحی'} required error={fe('title')} className="min-w-0 flex-1">
                <Input id={`${id}-title`} value={x.title} maxLength={ISSUE_LIMITS.actionTitleMax} onChange={(e) => patch(i, { title: e.target.value })} />
              </Field>
              {removable ? (
                <Button variant="ghost" className="mt-7 size-11 shrink-0 px-0" aria-label={`حذف اقدام ${fa(i + 1)}`} onClick={() => setRows((xs) => xs.filter((_, j) => j !== i))}><Trash2 aria-hidden /></Button>
              ) : null}
            </div>
            <div className="mt-3 grid gap-3 md:grid-cols-[1fr_1fr_1.3fr]">
              <Field id={`${id}-owner`} label="مسئول" required error={fe('owner')}>
                <Select id={`${id}-owner`} value={x.owner} onChange={(e) => patch(i, { owner: e.target.value as MeetingActionOwner, ownerUserId: '' })}>
                  <option value="company">{CORRECTIVE_OWNER_LABELS.company}</option>
                  <option value="team">{CORRECTIVE_OWNER_LABELS.team}</option>
                </Select>
              </Field>
              <Field id={`${id}-person`} label="فرد" optional error={fe('ownerUserId')}>
                <Select id={`${id}-person`} value={x.ownerUserId} onChange={(e) => patch(i, { ownerUserId: e.target.value })}>
                  <option value="">{x.owner === 'company' ? 'کل شرکت' : 'کل تیم'}</option>
                  {people[x.owner].map((p) => <option key={p.id} value={p.id}>{p.fullName}</option>)}
                </Select>
              </Field>
              <div className="min-w-0 space-y-1.5">
                <label htmlFor={`${id}-due`} className="block text-sm font-medium text-text-strong">مهلت <span className="font-normal text-muted">(اختیاری)</span></label>
                <JalaliDateField id={`${id}-due`} label={`مهلت اقدام ${fa(i + 1)}`} value={x.dueOn} onChange={(v) => patch(i, { dueOn: v })} invalid={!!fe('dueOn')} />
                {fe('dueOn') ? <p className="text-[13px] text-danger">{fe('dueOn')}</p> : null}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
