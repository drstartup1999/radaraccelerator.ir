import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BackLink, PROFILES_BASE, UsersSectionHeader } from '@/components/admin/users/bits';
import { ProfileEditor } from '@/components/admin/users/profile-editor';
import { requireModule } from '@/components/workspace/workspace-route';

export const metadata: Metadata = { title: 'پروفایل مجوز جدید' };

export default async function NewProfilePage() {
  const { me } = await requireModule('admin', 'admin.users');
  if (!me.adminPermissions.includes('users.permissions')) notFound();
  return (
    <div className="space-y-6">
      <BackLink href={PROFILES_BASE}>پروفایل‌های مجوز</BackLink>
      <UsersSectionHeader title="پروفایل مجوز جدید" subtitle="بخش‌ها و سطح دسترسی را انتخاب کنید. بعد در صفحه‌ی هر مدیر این پروفایل را به او بدهید." current={null} />
      <ProfileEditor profile={null} editable />
    </div>
  );
}
