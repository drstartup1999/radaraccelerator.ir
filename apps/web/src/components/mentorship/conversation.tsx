'use client';

import { CONVERSATION_LIMITS, type ConversationView } from '@radar/contracts';
import { Alert, Button, Card, cn, Field, Input, Select, Textarea } from '@radar/ui';
import { CheckCheck, LoaderCircle, RotateCcw, Send } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { formatJalaliDateTime } from '@/lib/format';
import { api, type ClientApiError } from '@/lib/client-api';

import { CONVERSATION_HOME } from './paths';

const API = { company: '/workspace/company/coach/conversations', coach: '/coach/conversations' } as const;
type Side = keyof typeof API;

const when = (iso: string) => formatJalaliDateTime(new Date(iso));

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
      if (!e.fields) setError(e.message);
      return null;
    } finally {
      setBusy(false);
    }
  }
  return { errors, error, busy, run };
}

/** Start a conversation: the company with its coaches, or a coach with one participant company. */
export function StartConversation({ side, companies, preset }: { side: Side; companies?: { id: string; name: string }[]; preset?: string }) {
  const router = useRouter();
  const [companyId, setCompanyId] = useState(companies?.some((c) => c.id === preset) ? preset! : '');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const { errors, error, busy, run } = useSubmit();
  return (
    <Card id="new" className="scroll-mt-24 space-y-4 p-5 md:p-6">
      <div>
        <h2 className="text-lg font-semibold">{side === 'company' ? 'پرسش یا موضوع تازه' : 'گفت‌وگوی تازه با شرکت'}</h2>
        <p className="mt-1 text-sm leading-7 text-muted">{side === 'company' ? 'پرسش، مشکل یا پیگیری خود را بنویسید؛ کوچ‌های برنامه همین‌جا پاسخ می‌دهند.' : 'پیام شما برای همه‌ی اعضای شرکت در «ارتباطات و منتورینگ» دیده می‌شود.'}</p>
      </div>
      {error ? <Alert tone="danger" title={error} /> : null}
      {side === 'coach' ? (
        <Field id="cv-company" label="شرکت" required error={errors.companyId}>
          <Select id="cv-company" value={companyId} onChange={(e) => setCompanyId(e.target.value)}>
            <option value="">انتخاب کنید</option>
            {(companies ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
      ) : null}
      <Field id="cv-subject" label="موضوع" required error={errors.subject}>
        <Input id="cv-subject" value={subject} maxLength={CONVERSATION_LIMITS.subjectMax} onChange={(e) => setSubject(e.target.value)} />
      </Field>
      <Field id="cv-body" label="پیام" required error={errors.body}>
        <Textarea id="cv-body" rows={4} value={body} maxLength={CONVERSATION_LIMITS.bodyMax} onChange={(e) => setBody(e.target.value)} />
      </Field>
      <div className="flex justify-end">
        <Button
          disabled={busy}
          aria-busy={busy}
          onClick={async () => {
            const r = await run(() => api<ConversationView>(side === 'company' ? API.company : API.coach, { method: 'POST', body: { ...(side === 'coach' ? { companyId: companyId || undefined } : {}), subject, body } }));
            if (r) router.push(`${CONVERSATION_HOME[side]}/${r.id}`);
          }}
        >
          {busy ? <LoaderCircle className="animate-spin" aria-hidden /> : <Send aria-hidden />} ارسال
        </Button>
      </div>
    </Card>
  );
}

/** The message history and the reply box; messages are never edited or deleted. */
export function ConversationThread({ side, initial }: { side: Side; initial: ConversationView }) {
  const router = useRouter();
  const [c, setC] = useState(initial);
  const [body, setBody] = useState('');
  const { errors, error, busy, run } = useSubmit();
  const mine = (s: 'company' | 'coach') => s === side;
  const update = (next: ConversationView | null) => {
    if (!next) return;
    setC(next);
    router.refresh();
  };
  return (
    <div className="space-y-4">
      <Card className="p-4 md:p-6">
        <ol className="space-y-4">
          {c.thread.map((m) => (
            <li key={m.id} className={cn('flex', mine(m.side) ? 'justify-start' : 'justify-end')}>
              <div className={cn('max-w-[min(100%,36rem)] rounded-[14px] px-4 py-3', mine(m.side) ? 'bg-primary-soft' : 'border border-border bg-surface-2')}>
                <div className="flex flex-wrap items-baseline gap-x-2 text-[13px] text-muted">
                  <span className="font-semibold text-text-strong">{m.author}</span>
                  <span>{m.side === 'coach' ? 'کوچ' : 'شرکت'}</span>
                  <span>{when(m.at)}</span>
                </div>
                <p className="mt-1.5 whitespace-pre-line text-[15px] leading-7">{m.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </Card>
      {error ? <Alert tone="danger" title={error} /> : null}
      {c.canPost ? (
        <Card className="space-y-3 p-4 md:p-5">
          <Field id="cv-reply" label={side === 'coach' ? 'پاسخ به شرکت' : 'پیام تازه'} error={errors.body} hint={side === 'company' && c.status === 'resolved' ? 'با فرستادن پیام، گفت‌وگو دوباره باز می‌شود.' : undefined}>
            <Textarea id="cv-reply" rows={3} value={body} maxLength={CONVERSATION_LIMITS.bodyMax} onChange={(e) => setBody(e.target.value)} />
          </Field>
          <div className="flex flex-wrap justify-between gap-2">
            {c.canResolve ? (
              c.status === 'open' ? (
                <Button variant="secondary" disabled={busy} onClick={async () => update(await run(() => api<ConversationView>(`${API.coach}/${c.id}/status`, { method: 'POST', body: { resolved: true } })))}><CheckCheck aria-hidden /> حل شد</Button>
              ) : (
                <Button variant="ghost" disabled={busy} onClick={async () => update(await run(() => api<ConversationView>(`${API.coach}/${c.id}/status`, { method: 'POST', body: { resolved: false } })))}><RotateCcw aria-hidden /> باز کردن دوباره</Button>
              )
            ) : <span />}
            <Button
              disabled={busy || body.trim().length < 2}
              aria-busy={busy}
              onClick={async () => {
                const r = await run(() => api<ConversationView>(`${API[side]}/${c.id}/messages`, { method: 'POST', body: { body } }));
                if (r) setBody('');
                update(r);
              }}
            >
              {busy ? <LoaderCircle className="animate-spin" aria-hidden /> : <Send aria-hidden />} ارسال
            </Button>
          </div>
        </Card>
      ) : (
        <Alert tone="info" title="فقط مشاهده">{side === 'company' ? 'پیام تازه برای شرکت‌های در حال اجرای برنامه است.' : 'این شرکت دیگر شرکت‌کننده‌ی فعال نیست؛ سابقه‌ی گفت‌وگو می‌ماند.'}</Alert>
      )}
    </div>
  );
}
