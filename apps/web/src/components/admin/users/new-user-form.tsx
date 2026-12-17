'use client';

import { createUserSchema, type AdminUserDetail, type AssignableRole } from '@radar/contracts';
import { Alert, Button, Card, Field, Input } from '@radar/ui';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { MobileField } from '@/components/auth/mobile-field';
import { api, type ClientApiError } from '@/lib/client-api';
import { USERS_BASE } from './bits';
import { RolePicker } from './role-picker';

type Errors = Partial<Record<'fullName' | 'mobile' | 'email' | 'roles', string>>;

export function NewUserForm({ canPrivileged, canSuper }: { canPrivileged: boolean; canSuper: boolean }) {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [roles, setRoles] = useState<AssignableRole[]>([]);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = createUserSchema.safeParse({ fullName, mobile, email, roles });
    if (!parsed.success) {
      const errs: Errors = {};
      for (const i of parsed.error.issues) errs[i.path[0] as keyof Errors] ??= i.message;
      setErrors(errs);
      document.getElementById(Object.keys(errs)[0] === 'roles' ? 'roles-error' : Object.keys(errs)[0]!)?.focus();
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const user = await api<AdminUserDetail>('/admin/users', { method: 'POST', body: { fullName, mobile, email, roles } });
      router.push(`${USERS_BASE}/${user.id}?created=1`);
      router.refresh();
    } catch (err) {
      const e2 = err as ClientApiError;
      const known = Object.fromEntries(Object.entries(e2.fields ?? {}).filter(([k]) => ['fullName', 'mobile', 'email', 'roles'].includes(k))) as Errors;
      if (Object.keys(known).length) setErrors(known);
      else setError(e2.message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Card className="space-y-8 p-5 md:p-7">
        <section className="space-y-5">
          <h2 className="text-lg font-semibold">اطلاعات حساب</h2>
          <Field id="fullName" label="نام و نام خانوادگی" error={errors.fullName} required>
            <Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="off" aria-invalid={!!errors.fullName || undefined} aria-describedby={errors.fullName ? 'fullName-error' : undefined} aria-required />
          </Field>
          <div className="grid gap-5 md:grid-cols-2">
            <MobileField value={mobile} onChange={setMobile} error={errors.mobile} required />
            <Field id="email" label="ایمیل" optional error={errors.email}>
              <Input id="email" type="email" dir="ltr" className="text-start" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" aria-invalid={!!errors.email || undefined} aria-describedby={errors.email ? 'email-error' : undefined} />
            </Field>
          </div>
        </section>
        <section className="space-y-3">
          <div>
            <h2 className="text-lg font-semibold">نقش‌ها</h2>
            <p className="mt-1 text-sm text-muted">هر نقش یک فضای کاری باز می‌کند. یک نفر می‌تواند چند نقش داشته باشد.</p>
          </div>
          <RolePicker value={roles} onChange={(r) => { setRoles(r); setErrors((x) => ({ ...x, roles: undefined })); }} canPrivileged={canPrivileged} canSuper={canSuper} invalid={!!errors.roles} describedBy={errors.roles ? 'roles-error' : undefined} />
          {errors.roles ? <p id="roles-error" tabIndex={-1} className="text-[13px] text-danger">{errors.roles}</p> : null}
        </section>
        {error ? <Alert tone="danger" title={error} /> : null}
        <div className="flex flex-wrap gap-2 border-t border-border pt-5">
          <Button type="submit" loading={busy}>ساخت حساب</Button>
          <Button type="button" variant="ghost" onClick={() => router.push(USERS_BASE)}>انصراف</Button>
        </div>
      </Card>
      <aside className="space-y-3 text-sm leading-7 text-muted">
        <Card className="p-5">
          <h2 className="font-semibold text-text-strong">بعد از ساخت</h2>
          <ul className="mt-2 list-disc space-y-1 ps-5 marker:text-border-strong">
            <li>کاربر با همین شماره و کد پیامکی وارد می‌شود؛ رمزی ساخته نمی‌شود.</li>
            <li>برای مدیرها، در صفحه‌ی کاربر پروفایل مجوز انتخاب کنید؛ بدون آن فقط داشبورد را می‌بینند.</li>
            <li>ساخت حساب در گزارش رویدادها ثبت می‌شود.</li>
          </ul>
        </Card>
      </aside>
    </form>
  );
}
