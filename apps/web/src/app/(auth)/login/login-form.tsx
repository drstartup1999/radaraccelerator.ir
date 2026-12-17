'use client';

import { WORKSPACE_BASE_PATH, normalizeMobile, type Me, type RequestOtpResult } from '@radar/contracts';
import { Button } from '@radar/ui';
import { Smartphone } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { CodeStep, useCountdown } from '@/components/auth/code-step';
import { FormError, TestCodeHint } from '@/components/auth/form-bits';
import { MobileField } from '@/components/auth/mobile-field';
import { api, type ClientApiError } from '@/lib/client-api';

const INVALID_MOBILE = 'شماره‌ی موبایل معتبر نیست. نمونه: ۰۹۱۲۳۴۵۶۷۸۹';

export function LoginForm({ next, devHint }: { next: string | null; devHint: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState<'mobile' | 'code'>('mobile');
  const [mobile, setMobile] = useState('');
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useCountdown();

  async function requestCode(e?: FormEvent) {
    e?.preventDefault();
    setError(null);
    const normalized = normalizeMobile(mobile);
    if (!normalized) {
      setFieldError(INVALID_MOBILE);
      return;
    }
    setFieldError(undefined);
    setBusy(true);
    try {
      const r = await api<RequestOtpResult>('/auth/otp/request', { method: 'POST', body: { mobile: normalized } });
      setMobile(normalized);
      setStep('code');
      setResendIn(r.resendAfter);
    } catch (err) {
      const e2 = err as ClientApiError;
      setError(e2.message);
      if (e2.retryAfter) {
        setMobile(normalized);
        setResendIn(e2.retryAfter);
        setStep('code');
      }
    } finally {
      setBusy(false);
    }
  }

  async function verify(code: string) {
    setError(null);
    setBusy(true);
    try {
      await api('/auth/otp/verify', { method: 'POST', body: { mobile, code } });
      const me = await api<Me>('/me');
      const home = me.workspaces[0];
      router.replace(next ?? (home ? WORKSPACE_BASE_PATH[home] : '/'));
      router.refresh();
    } catch (err) {
      setError((err as ClientApiError).message);
      setBusy(false);
    }
  }

  return (
    <>
      {step === 'mobile' ? (
        <form onSubmit={requestCode} noValidate>
          <span className="flex size-12 items-center justify-center rounded-[14px] bg-primary-soft text-link">
            <Smartphone className="size-6" aria-hidden />
          </span>
          <h1 className="mt-6 text-[26px] font-bold">ورود به رادار</h1>
          <p className="mt-2 leading-7 text-muted">شماره‌ی موبایل حساب خود را وارد کنید تا کد ورود پیامک شود.</p>
          <div className="mt-8">
            <MobileField value={mobile} onChange={(v) => { setMobile(v); setFieldError(undefined); }} error={fieldError} autoFocus />
          </div>
          <FormError message={error} />
          <Button type="submit" size="lg" className="mt-6 w-full" loading={busy}>دریافت کد ورود</Button>
          <p className="mt-8 text-center text-sm text-muted">
            حساب ندارید؟{' '}
            <Link href="/register" className="font-medium text-link hover:underline">ثبت‌نام شرکت</Link>
          </p>
          <p className="mt-2 text-center text-sm">
            <Link href="/forgot-password" className="inline-flex min-h-11 items-center text-muted underline-offset-4 hover:text-text-strong hover:underline">
              کد نمی‌رسد یا شماره‌تان عوض شده؟
            </Link>
          </p>
        </form>
      ) : (
        <CodeStep
          mobile={mobile}
          title="کد ورود را وارد کنید"
          submitLabel="ورود"
          busy={busy}
          error={error}
          resendIn={resendIn}
          onBack={() => { setStep('mobile'); setError(null); }}
          onResend={() => requestCode()}
          onSubmit={verify}
        />
      )}
      {devHint ? <TestCodeHint /> : null}
    </>
  );
}
