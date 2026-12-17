import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ArticleEditor } from '@/components/admin/content/article-editor';
import { NEWS_BASE } from '@/components/admin/content/bits';
import { BackLink } from '@/components/admin/users/bits';
import { requireModule } from '@/components/workspace/workspace-route';

export const metadata: Metadata = { title: 'مطلب تازه' };

export default async function NewArticlePage() {
  const { me } = await requireModule('admin', 'admin.content');
  if (!me.adminPermissions.includes('content.manage')) redirect(NEWS_BASE);
  return (
    <div className="space-y-6">
      <BackLink href={NEWS_BASE}>اخبار و بلاگ</BackLink>
      <h1 className="text-2xl font-bold md:text-[28px]">مطلب تازه</h1>
      <ArticleEditor article={null} canManage />
    </div>
  );
}
