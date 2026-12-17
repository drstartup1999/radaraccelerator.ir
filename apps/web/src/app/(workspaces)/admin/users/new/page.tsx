import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BackLink, UsersSectionHeader, USERS_BASE } from '@/components/admin/users/bits';
import { NewUserForm } from '@/components/admin/users/new-user-form';
import { requireModule } from '@/components/workspace/workspace-route';

export const metadata: Metadata = { title: 'کاربر جدید' };

export default async function NewUserPage() {
  const { me } = await requireModule('admin', 'admin.users');
  if (!me.adminPermissions.includes('users.manage')) notFound();
  return (
    <div className="space-y-6">
      <BackLink href={USERS_BASE}>کاربران و دسترسی‌ها</BackLink>
      <UsersSectionHeader
        title="کاربر جدید"
        subtitle="برای کوچ، منتور، ارزیاب، عضو شورا یا مدیر حساب بسازید. شرکت‌ها خودشان از صفحه‌ی ثبت‌نام حساب می‌سازند."
        current={null}
      />
      <NewUserForm canPrivileged={me.adminPermissions.includes('users.permissions')} canSuper={me.roles.includes('super_admin')} />
    </div>
  );
}
