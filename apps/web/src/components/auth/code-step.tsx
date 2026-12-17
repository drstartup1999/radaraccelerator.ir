'use client';

import { OTP_LENGTH } from '@radar/contracts';
import { Button } from '@radar/ui';
import { ArrowRight, MessageSquareText } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { toPersianDigits } from '@/lib/format';
import { FormError } from './form-bits';
import { OtpInput } from './otp-input';

/** Counts down the seconds until a new code may be requested. */
export function useCountdown() {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  return [left, setLeft] as const;
}

const clock = (s: number) => toPersianDigits(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);

/** Second step of sign-in and sign-up: the texted code. Shared so both look and behave the same. */
export function CodeStep({
  mobile,
  title,
  submitLabel,
  busy,
  error,
  resendIn,
  onBack,
  onResend,
  onSubmit,
}: {
  mobile: string;
  title: string;
  submitLabel: string;
  busy: boolean;
  error: string | null;
  resendIn: number;
  onBack: () => void;
  onResend: () => void;
  onSubmit: (code: string) => void;
}) {
  const [code, setCode] = useState('');
  const [local, setLocal] = useState<string | null>(null);
  const shown = local ?? error;

  // A failed attempt clears the boxes so the next try starts clean.
  useEffect(() => {
    if (error) setCode('');
  }, [error]);

  function submit(e?: FormEvent, value = code) {
    e?.preventDefault();
    if (value.length !== OTP_LENGTH) {
      setLocal(`کد ${toPersianDigits(String(OTP_LENGTH))} رقمی را کامل وارد کنید.`);
      return;
    }
    setLocal(null);
    onSubmit(value);
  }

  return (
    <form onSubmit={submit} noValidate>
      <span className="flex size-12 items-center justify-center rounded-[14px] bg-primary-soft text-link">
        <MessageSquareText className="size-6" aria-hidden />
      </span>
      <h1 className="mt-6 text-[26px] font-bold">{title}</h1>
      <p className="mt-2 leading-7 text-muted">
        کد {toPersianDigits(String(OTP_LENGTH))} رقمی به{' '}
        <span dir="ltr" className="font-semibold text-text-strong">{toPersianDigits(mobile)}</span> پیامک شد.
      </p>
      <button type="button" onClick={onBack} className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-link hover:underline">
        <ArrowRight className="size-4" aria-hidden />
        ویرایش شماره
      </button>
      <div className="mt-6">
        <OtpInput
          label="کد تأیید"
          value={code}
          onChange={(v) => {
            setCode(v);
            setLocal(null);
          }}
          onComplete={(v) => !busy && submit(undefined, v)}
          invalid={!!shown}
          disabled={busy}
          describedBy={shown ? 'auth-error' : undefined}
        />
      </div>
      <FormError message={shown} />
      <div className="mt-4 text-center text-sm" aria-live="polite">
        {resendIn > 0 ? (
          <span className="text-muted">
            ارسال دوباره تا <span className="tabular font-semibold text-text-strong">{clock(resendIn)}</span>
          </span>
        ) : (
          <button type="button" onClick={onResend} disabled={busy} className="inline-flex min-h-11 items-center font-medium text-link hover:underline disabled:opacity-50">
            ارسال دوباره‌ی کد
          </button>
        )}
      </div>
      <Button type="submit" size="lg" className="mt-6 w-full" loading={busy}>
        {submitLabel}
      </Button>
    </form>
  );
}
