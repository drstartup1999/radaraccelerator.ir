import { Badge } from '@radar/ui';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BackLink, PROFILES_BASE, UsersSectionHeader } from '@/components/admin/users/bits';
import { ProfileEditor } from '@/components/admin/users/profile-editor';
import { requireModule } from '@/components/workspace/workspace-route';
import { getPermissionProfile } from '@/lib/server-api';

export const metadata: Metadata = { title: 'پروفایل مجوز' };

export default async function ProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { me } = await requireModule('admin', 'admin.users');
  const { id } = await params;
  const profile = await getPermissionProfile(id);
  if (!profile) notFound();
  const editable = me.adminPermissions.includes('users.permissions');
  return (
    <div className="space-y-6">
      <BackLink href={PROFILES_BASE}>پروفایل‌های مجوز</BackLink>
      <UsersSectionHeader
        title={profile.name}
        subtitle={
          <>
            {profile.system ? <Badge className="me-2">پیش‌فرض</Badge> : null}
            {editable ? 'نام، توضیح و مجوزها را ویرایش کنید.' : 'برای ویرایش، مجوز «تغییر نقش مدیر و مجوزها» لازم است.'}
          </>
        }
        current={null}
      />
      <ProfileEditor profile={profile} editable={editable} />
    </div>
  );
}
