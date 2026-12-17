import { isScheduled } from '@radar/contracts';
import { Alert } from '@radar/ui';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArticleEditor } from '@/components/admin/content/article-editor';
import { ContentStatusBadge, NEWS_BASE } from '@/components/admin/content/bits';
import { BackLink } from '@/components/admin/users/bits';
import { requireModule } from '@/components/workspace/workspace-route';
import { formatJalaliDateTime } from '@/lib/format';
import { getAdminArticle } from '@/lib/server-api';

export const metadata: Metadata = { title: 'ویرایش مطلب' };

export default async function EditArticlePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const { me } = await requireModule('admin', 'admin.content');
  const [{ id }, { created }] = await Promise.all([params, searchParams]);
  const article = await getAdminArticle(id);
  if (!article) notFound();
  const scheduled = isScheduled(article);
  return (
    <div className="space-y-6">
      <BackLink href={NEWS_BASE}>اخبار و بلاگ</BackLink>
      {created ? <Alert tone="success" title="مطلب ساخته شد">{article.status === 'draft' ? 'هنوز پیش‌نویس است و در سایت دیده نمی‌شود.' : 'تغییرها ذخیره شد.'}</Alert> : null}
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="min-w-0 text-2xl font-bold md:text-[28px]">{article.title}</h1>
        <ContentStatusBadge status={article.status} scheduled={scheduled} />
      </div>
      {scheduled ? <p className="-mt-3 text-muted">{`در ${formatJalaliDateTime(new Date(article.publishedAt!))} خودکار منتشر می‌شود.`}</p> : null}
      <ArticleEditor key={article.updatedAt} article={article} canManage={me.adminPermissions.includes('content.manage')} />
    </div>
  );
}
