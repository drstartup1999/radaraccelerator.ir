import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { TemplateBuilder, type BuilderTab } from '@/components/admin/templates/builder';
import { requireModule } from '@/components/workspace/workspace-route';
import { getFormTemplate } from '@/lib/server-api';

export const metadata: Metadata = { title: 'فرم‌ساز' };

const TABS: BuilderTab[] = ['build', 'preview', 'versions', 'settings'];

export default async function TemplatePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { me } = await requireModule('admin', 'admin.reports');
  if (!me.adminPermissions.includes('templates.view')) notFound();
  const [{ id }, { tab }] = await Promise.all([params, searchParams]);
  const t = await getFormTemplate(id);
  if (!t) notFound();
  return <TemplateBuilder key={t.id} template={t} canManage={me.adminPermissions.includes('templates.manage')} initialTab={TABS.includes(tab as BuilderTab) ? (tab as BuilderTab) : 'build'} />;
}
