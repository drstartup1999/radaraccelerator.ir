'use client';

import { INFO_REQUEST_MAX, type InfoRequest } from '@radar/contracts';
import { Badge, Button, Card, Field, Textarea } from '@radar/ui';
import { FolderUp, MessageSquareReply, Send } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, type ClientApiError } from '@/lib/client-api';
import { formatJalaliDate } from '@/lib/format';
import { COMPANY_BASE } from './bits';

const day = (iso: string) => formatJalaliDate(new Date(iso), { day: 'numeric', month: 'long', year: 'numeric' });
const LABEL: Record<InfoRequest['status'], { text: string; tone: 'warning' | 'primary' | 'success' }> = {
  open: { text: 'منتظر پاسخ شما', tone: 'warning' },
  answered: { text: 'پاسخ داده شد', tone: 'primary' },
  closed: { text: 'تکمیل شد', tone: 'success' },
};

/** Follow-up requests from the program's staff for missing documents or information (Coach spec §3.3 B.3). */
export function InfoRequests({ requests }: { requests: InfoRequest[] }) {
  if (!requests.length) return null;
  const open = requests.filter((r) => r.status === 'open').length;
  return (
    <Card id="requests" className="min-w-0 scroll-mt-24">
      <div className="border-b border-border px-5 py-4">
        <h2 className="text-lg font-semibold">درخواست‌های مدرک و اطلاعات تکمیلی</h2>
        <p className="mt-0.5 text-sm text-muted">{open ? 'کارشناسان پذیرش برای ادامه‌ی بررسی به این موارد نیاز دارند.' : 'همه‌ی درخواست‌ها پاسخ داده شده‌اند.'}</p>
      </div>
      <ul className="divide-y divide-border">
        {requests.map((r) => (
          <Item key={r.id} r={r} />
        ))}
      </ul>
    </Card>
  );
}

function Item({ r }: { r: InfoRequest }) {
  const router = useRouter();
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reply = async () => {
    setBusy(true);
    setError(null);
    try {
      await api(`/workspace/company/application/requests/${r.id}/reply`, { method: 'POST', body: { body } });
      router.refresh();
    } catch (e) {
      const err = e as ClientApiError;
      setError(err.fields?.body ?? err.message);
      setBusy(false);
    }
  };
  const id = `reply-${r.id}`;
  return (
    <li className="px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge tone={LABEL[r.status].tone} dot>{LABEL[r.status].text}</Badge>
        <span className="text-[13px] text-muted">{[r.requestedBy?.fullName, day(r.createdAt)].filter(Boolean).join(' · ')}</span>
      </div>
      <p className="mt-2 whitespace-pre-line break-words leading-7 text-text-strong">{r.body}</p>
      {r.reply ? (
        <div className="mt-3 rounded-[10px] bg-surface-2 px-3.5 py-3">
          <div className="flex items-center gap-1.5 text-[13px] text-muted"><MessageSquareReply className="size-4" aria-hidden /> پاسخ {r.reply.by?.fullName ?? 'شما'} · {day(r.reply.at)}</div>
          <p className="mt-1 whitespace-pre-line break-words leading-7 text-text">{r.reply.body}</p>
        </div>
      ) : null}
      {r.status === 'open' ? (
        <div className="mt-4 space-y-3">
          <Field id={id} label="پاسخ شما" hint="اگر مدرکی خواسته شده، اول آن را در بخش مدارک بارگذاری کنید و این‌جا بنویسید." error={error ?? undefined}>
            <Textarea id={id} rows={3} maxLength={INFO_REQUEST_MAX} value={body} onChange={(e) => setBody(e.target.value)} aria-invalid={!!error} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button onClick={reply} loading={busy} disabled={body.trim().length < 2}>
              <Send className="size-4" aria-hidden />
              فرستادن پاسخ
            </Button>
            <Link href={`${COMPANY_BASE}/documents`} className="inline-flex h-[var(--control-h)] items-center gap-2 rounded-control border border-border-strong px-4 text-sm font-medium text-text hover:bg-surface-2">
              <FolderUp className="size-4" aria-hidden />
              بارگذاری مدرک
            </Link>
          </div>
        </div>
      ) : null}
    </li>
  );
}
