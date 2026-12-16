'use client';

import { OTP_LENGTH, WORKSPACE_BASE_PATH, normalizeMobile, toAsciiDigits, type Me, type RequestOtpResult } from '@radar/contracts';
import { Button, Card, cn } from '@radar/ui';
import { ArrowRight, Info } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, type ClientApiError } from '@/lib/client-api';
import { toPersianDigits } from '@/lib/format';

type Step = 'mobile' | 'code';

export function LoginForm({ next, devHint }: { next: string | null; devHint: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>('mobile');
  const [mobile, setMobile] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  useEffect(() => {
    if (step === 'code') codeRef.current?.focus();
  }, [step]);

  async function requestCode(e?: FormEvent) {
    e?.preventDefault();
    setError(null);
    const normalized = normalizeMobile(mobile);
    if (!normalized) {
      setError('شماره‌ی موبایل معتبر نیست. نمونه: ۰۹۱۲۳۴۵۶۷۸۹');
      return;
    }
    setBusy(true);
    try {
      const r = await api<RequestOtpResult>('/auth/otp/request', { method: 'POST', body: { mobile: normalized } });
      setMobile(normalized);
      setStep('code');
      setCode('');
      setResendIn(r.resendAfter);
    } catch (err) {
      const e2 = err as ClientApiError;
      setError(e2.message);
      if (e2.retryAfter) {
        setResendIn(e2.retryAfter);
        if (step === 'mobile') setStep('code');
      }
    } finally {
      setBusy(false);
    }
  }

  async function verify(e?: FormEvent, value = code) {
    e?.preventDefault();
    setError(null);
    if (value.length !== OTP_LENGTH) {
      setError(`کد ${toPersianDigits(String(OTP_LENGTH))} رقمی را کامل وارد کنید.`);
      return;
    }
    setBusy(true);
    try {
      await api('/auth/otp/verify', { method: 'POST', body: { mobile, code: value } });
      const me = await api<Me>('/me');
      const home = me.workspaces[0];
      router.replace(next ?? (home ? WORKSPACE_BASE_PATH[home] : '/'));
      router.refresh();
    } catch (err) {
      setError((err as ClientApiError).message);
      setBusy(false);
    }
  }

  function onCodeChange(raw: string) {
    const v = toAsciiDigits(raw).replace(/\D/g, '').slice(0, OTP_LENGTH);
    setCode(v);
    if (v.length === OTP_LENGTH && !busy) void verify(undefined, v);
  }

  return (
    <Card className="p-6 md:p-8">
      {step === 'mobile' ? (
        <form onSubmit={requestCode} noValidate>
          <h1 className="text-[22px] font-bold">ورود به رادار</h1>
          <p className="mt-1.5 text-[15px] text-muted">شماره‌ی موبایل خود را وارد کنید تا کد ورود برایتان پیامک شود.</p>
          <label htmlFor="mobile" className="mt-7 block text-sm font-medium">شماره‌ی موبایل</label>
          <input
            id="mobile"
            name="mobile"
            inputMode="numeric"
            autoComplete="tel"
            dir="ltr"
            placeholder="0912 345 6789"
            value={mobile}
            onChange={(e) => setMobile(e.target.value)}
            aria-invalid={!!error}
            aria-describedby={error ? 'login-error' : undefined}
            className={cn(input, 'text-left tracking-wide')}
            autoFocus
          />
          {error ? <p id="login-error" role="alert" className="mt-2 text-sm text-danger">{error}</p> : null}
          <Button type="submit" className="mt-6 w-full" loading={busy}>دریافت کد ورود</Button>
          <p className="mt-6 text-center text-sm text-muted">
            حساب ندارید؟{' '}
            <Link href="/register" className="font-medium text-link hover:underline">ثبت‌نام شرکت</Link>
          </p>
        </form>
      ) : (
        <form onSubmit={verify} noValidate>
          <button type="button" onClick={() => { setStep('mobile'); setError(null); }} className="mb-4 inline-flex items-center gap-1.5 text-sm text-link hover:underline">
            <ArrowRight className="size-4" aria-hidden />
            تغییر شماره
          </button>
          <h1 className="text-[22px] font-bold">کد ورود را وارد کنید</h1>
          <p className="mt-1.5 text-[15px] text-muted">
            کد {toPersianDigits(String(OTP_LENGTH))} رقمی به شماره‌ی <span dir="ltr" className="font-medium text-text">{toPersianDigits(mobile)}</span> پیامک شد.
          </p>
          <label htmlFor="code" className="mt-7 block text-sm font-medium">کد ورود</label>
          <input
            id="code"
            ref={codeRef}
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            dir="ltr"
            maxLength={OTP_LENGTH}
            value={code}
            onChange={(e) => onCodeChange(e.target.value)}
            aria-invalid={!!error}
            aria-describedby={error ? 'login-error' : undefined}
            className={cn(input, 'text-center text-xl font-semibold tracking-[0.6em]')}
          />
          {error ? <p id="login-error" role="alert" className="mt-2 text-sm text-danger">{error}</p> : null}
          <Button type="submit" className="mt-6 w-full" loading={busy}>ورود</Button>
          <div className="mt-5 text-center text-sm">
            {resendIn > 0 ? (
              <span className="text-muted tabular">ارسال دوباره تا {toPersianDigits(String(resendIn))} ثانیه‌ی دیگر</span>
            ) : (
              <button type="button" onClick={() => requestCode()} className="font-medium text-link hover:underline" disabled={busy}>
                ارسال دوباره‌ی کد
              </button>
            )}
          </div>
        </form>
      )}
      {devHint ? (
        <div className="mt-6 flex gap-2 rounded-control border border-dashed border-border-strong bg-surface-2 p-3 text-xs leading-6 text-muted">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>محیط آزمایشی: کد ورود حساب‌های آزمایشی ۱۱۱۱۱ است. فهرست حساب‌ها در docs/process/test-accounts.md.</span>
        </div>
      ) : null}
    </Card>
  );
}

const input =
  'mt-2 block h-[var(--control-h)] w-full rounded-control border border-border-strong bg-surface px-4 text-[16px] text-text-strong outline-none transition-[border-color,box-shadow] placeholder:text-muted/70 focus:border-focus focus:ring-2 focus:ring-[color-mix(in_oklab,var(--color-focus)_25%,transparent)] aria-[invalid=true]:border-danger';
