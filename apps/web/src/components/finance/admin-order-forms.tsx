'use client';

import { REFUND_LIMITS, type AdminOrderView, type AdminPaymentView } from '@radar/contracts';
import { Alert, Button, Dialog, Field, Input, Select, Textarea } from '@radar/ui';
import { LoaderCircle, RefreshCw, RotateCcw, Search, X } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { api, type ClientApiError } from '@/lib/client-api';
import { formatToman, toPersianDigits } from '@/lib/format';
import { groupDigits } from './forms';

const Spin = () => <LoaderCircle className="animate-spin" aria-hidden />;
const key = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

/** Search and status filter kept in the URL (orders and transactions lists). */
export function ListFilters({ placeholder, label, statuses }: { placeholder: string; label: string; statuses: { value: string; label: string }[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [pending, start] = useTransition();
  const first = useRef(true);

  function push(next: Record<string, string>) {
    const sp = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) {
      if (v && v !== 'all') sp.set(k, v);
      else sp.delete(k);
    }
    sp.delete('page');
    start(() => router.replace(sp.size ? `${pathname}?${sp}` : pathname, { scroll: false }));
  }

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => push({ q: q.trim() }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <div className="flex flex-wrap items-center gap-2 p-3" aria-busy={pending}>
      <div className="relative min-w-[220px] flex-[2]">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <Input type="search" aria-label={label} placeholder={placeholder} value={q} onChange={(e) => setQ(e.target.value)} className="ps-9 pe-9 [&::-webkit-search-cancel-button]:hidden" />
        {q ? (
          <button type="button" onClick={() => setQ('')} className="absolute end-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-control text-muted hover:text-text" aria-label="پاک کردن جست‌وجو">
            <X className="size-4" aria-hidden />
          </button>
        ) : null}
      </div>
      <Select aria-label="وضعیت" className="w-full sm:w-auto sm:min-w-48" value={params.get('status') ?? 'all'} onChange={(e) => push({ status: e.target.value })}>
        {statuses.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
      </Select>
    </div>
  );
}

/** Finance asks the gateway again about an attempt whose result is not known. */
export function AdminRecheck({ orderId, paymentId }: { orderId: string; paymentId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <Button
        variant="secondary"
        size="sm"
        disabled={busy}
        aria-busy={busy}
        onClick={async () => {
          setBusy(true);
          setError('');
          try {
            await api<AdminOrderView>(`/admin/finance/orders/${orderId}/payments/${paymentId}/verify`, { method: 'POST' });
            router.refresh();
          } catch (x) {
            setError((x as ClientApiError).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? <Spin /> : <RefreshCw aria-hidden />} استعلام از درگاه
      </Button>
      {error ? <span className="text-[13px] text-danger">{error}</span> : null}
    </span>
  );
}

/** Full or partial refund of one successful payment, through its gateway; needs a reason (kept internal). */
export function RefundButton({ order, payment }: { order: AdminOrderView; payment: AdminPaymentView }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [full, setFull] = useState(true);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [idem, setIdem] = useState(key);
  const id8 = payment.id.slice(0, 8);
  const max = Math.floor(payment.refundableIrr / 10);

  function reset() {
    setFull(true);
    setAmount('');
    setReason('');
    setErrors({});
    setError('');
    setIdem(key());
  }
  async function submit() {
    setBusy(true);
    setErrors({});
    setError('');
    try {
      await api<AdminOrderView>(`/admin/finance/orders/${order.id}/payments/${payment.id}/refund`, { method: 'POST', body: { full, amountToman: full ? '' : amount, reason, idempotencyKey: idem, version: order.version } });
      setOpen(false);
      reset();
      router.refresh();
    } catch (x) {
      const e = x as ClientApiError;
      setError(e.message);
      setErrors(e.fields ?? {});
      if (e.status !== 400) setIdem(key());
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)} aria-label={`استرداد پرداخت ${formatToman(payment.amountIrr)}`}>
        <RotateCcw aria-hidden /> استرداد
      </Button>
      <Dialog
        open={open}
        onClose={() => { setOpen(false); reset(); }}
        title="استرداد وجه"
        footer={
          <>
            <Button variant="secondary" onClick={() => { setOpen(false); reset(); }}>انصراف</Button>
            <Button variant="destructive" disabled={busy} aria-busy={busy} onClick={submit}>{busy ? <Spin /> : null} استرداد {full ? formatToman(payment.refundableIrr) : ''}</Button>
          </>
        }
      >
        <div className="space-y-4">
          {error ? <Alert tone="danger" title={error} /> : null}
          <p className="text-[14.5px] leading-7 text-muted">
            مبلغ از همان درگاهی که پرداخت را گرفته به حساب شرکت برمی‌گردد و قابل بازگشت نیست. مانده‌ی قابل استرداد: <span className="tabular font-semibold text-text-strong">{formatToman(payment.refundableIrr)}</span>
            {payment.duplicate ? '. این پرداخت تکراری است؛ استرداد آن وضعیت سفارش را تغییر نمی‌دهد.' : '. استرداد کامل سفارش دسترسی شرکت به دوره را برمی‌دارد؛ استرداد جزئی دسترسی را نگه می‌دارد.'}
          </p>
          <fieldset className="space-y-2">
            <legend className="mb-1 text-[14.5px] font-medium text-text">مبلغ</legend>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] border border-border px-3">
              <input type="radio" name={`rf-${id8}-kind`} checked={full} onChange={() => setFull(true)} className="size-4 accent-[var(--color-primary)]" />
              <span>همه‌ی مانده ({formatToman(payment.refundableIrr)})</span>
            </label>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] border border-border px-3">
              <input type="radio" name={`rf-${id8}-kind`} checked={!full} onChange={() => setFull(false)} className="size-4 accent-[var(--color-primary)]" />
              <span>بخشی از مبلغ</span>
            </label>
          </fieldset>
          {!full ? (
            <Field id={`rf-${id8}-amount`} label="مبلغ استرداد (تومان)" hint={`حداکثر ${toPersianDigits(max.toLocaleString('en-US').replace(/,/g, '٬'))} تومان`} error={errors.amountToman}>
              <Input id={`rf-${id8}-amount`} inputMode="numeric" dir="ltr" className="text-start tabular" value={amount} onChange={(e) => setAmount(groupDigits(e.target.value))} />
            </Field>
          ) : null}
          <Field id={`rf-${id8}-reason`} label="دلیل استرداد" hint="فقط مدیران مالی می‌بینند؛ شرکت مبلغ و تاریخ را می‌بیند." error={errors.reason}>
            <Textarea id={`rf-${id8}-reason`} rows={3} maxLength={REFUND_LIMITS.reasonMax} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
        </div>
      </Dialog>
    </>
  );
}
