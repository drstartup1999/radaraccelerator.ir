import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { TEMPLATES_BASE } from '@/components/admin/templates/bits';
import { NewTemplateForm } from '@/components/admin/templates/new-template-form';
import { BackLink } from '@/components/admin/users/bits';
import { requireModule } from '@/components/workspace/workspace-route';

export const metadata: Metadata = { title: 'قالب جدید' };

export default async function NewTemplatePage() {
  const { me } = await requireModule('admin', 'admin.reports');
  if (!me.adminPermissions.includes('templates.manage')) notFound();
  return (
    <div className="space-y-6">
      <BackLink href={TEMPLATES_BASE}>قالب‌ها</BackLink>
      <div>
        <h1 className="text-2xl font-bold md:text-[28px]">قالب جدید</h1>
        <p className="mt-1 text-muted">اول نام و کاربرد؛ پرسش‌ها را در قدم بعد، در فرم‌ساز اضافه می‌کنید.</p>
      </div>
      <NewTemplateForm />
    </div>
  );
}
