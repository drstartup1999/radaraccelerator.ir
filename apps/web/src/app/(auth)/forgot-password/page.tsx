import { buttonVariants, cn } from '@radar/ui';
import { KeyRound, MessageSquareOff, PhoneOff, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { pageMetadata } from '@/lib/page-metadata';

export const metadata = pageMetadata({
  title: 'بازیابی دسترسی',
  description: 'ورود به رادار رمز عبور ندارد و با کد پیامکی انجام می‌شود. اگر کد نمی‌رسد یا شماره‌ی موبایل‌تان عوض شده، از این راهنما کمک بگیرید.',
  path: '/forgot-password',
});

/**
 * Sign-in is by texted code only (P-14 in docs/decisions.md), so there is no password to reset. This page explains
 * what to do instead. How support changes an account's number is not defined yet
 * (docs/process/inputs-needed.md), so the page only points to the contact page and promises no steps.
 */
export default function ForgotPasswordPage() {
  return (
    <div>
      <span className="flex size-12 items-center justify-center rounded-[14px] bg-primary-soft text-link">
        <KeyRound className="size-6" aria-hidden />
      </span>
      <h1 className="mt-6 text-[26px] font-bold">بازیابی دسترسی</h1>
      <p className="mt-2 leading-7 text-muted">
        ورود به رادار رمز عبور ندارد؛ هر بار یک کد یک‌بارمصرف به موبایل‌تان پیامک می‌شود. پس چیزی برای فراموش کردن نیست.
      </p>

      <ul className="mt-8 space-y-3" aria-label="مشکل‌های رایج">
        <li className="rounded-card border border-border bg-surface p-4">
          <div className="flex items-center gap-2.5 font-semibold text-text-strong">
            <MessageSquareOff className="size-5 text-link" aria-hidden />
            کد پیامک نمی‌رسد
          </div>
          <ul className="mt-2 list-disc space-y-1 ps-11 text-sm leading-7 text-muted marker:text-border-strong">
            <li>شماره را دوباره بررسی کنید؛ کد فقط به شماره‌ای می‌رسد که با آن ثبت‌نام کرده‌اید.</li>
            <li>تا پایان شمارش معکوس صبر کنید و «ارسال دوباره‌ی کد» را بزنید.</li>
            <li>اگر هنوز حساب ندارید، از «ثبت‌نام شرکت» شروع کنید.</li>
          </ul>
        </li>
        <li className="rounded-card border border-border bg-surface p-4">
          <div className="flex items-center gap-2.5 font-semibold text-text-strong">
            <PhoneOff className="size-5 text-link" aria-hidden />
            شماره‌ی موبایل‌تان عوض شده
          </div>
          <p className="mt-2 ps-[30px] text-sm leading-7 text-muted">
            برای عوض کردن شماره‌ی حساب، از صفحه‌ی تماس با ما با پشتیبانی رادار در ارتباط باشید.
          </p>
        </li>
      </ul>

      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        <Link href="/login" className={cn(buttonVariants({ size: 'lg' }), 'w-full')}>بازگشت به ورود</Link>
        <Link href="/contact" className={cn(buttonVariants({ variant: 'secondary', size: 'lg' }), 'w-full')}>تماس با پشتیبانی</Link>
      </div>
      <p className="mt-6 flex items-start gap-2 text-[13px] leading-6 text-muted">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        کد ورود فقط برای خود شماست؛ آن را برای هیچ‌کس نفرستید.
      </p>
    </div>
  );
}
