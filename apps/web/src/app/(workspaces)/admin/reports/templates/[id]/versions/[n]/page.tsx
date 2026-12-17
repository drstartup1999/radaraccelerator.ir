import { Card } from '@radar/ui';
import { Lock } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PurposeBadge, templateHref } from '@/components/admin/templates/bits';
import { VersionView } from '@/components/admin/templates/version-view';
import { BackLink } from '@/components/admin/users/bits';
import { requireModule } from '@/components/workspace/workspace-route';
import { formatJalaliDateTime, formatNumber } from '@/lib/format';
import { getFormVersion } from '@/lib/server-api';

export const metadata: Metadata = { title: 'نسخه‌ی قالب' };

export default async function VersionPage({ params }: { params: Promise<{ id: string; n: string }> }) {
  const { me } = await requireModule('admin', 'admin.reports');
  if (!me.adminPermissions.includes('templates.view')) notFound();
  const { id, n } = await params;
  const number = Number.parseInt(n, 10);
  if (!Number.isInteger(number) || number < 1) notFound();
  const v = await getFormVersion(id, number);
  if (!v) notFound();
  return (
    <div className="space-y-6">
      <BackLink href={`${templateHref(id)}?tab=versions`}>{v.templateName}</BackLink>
      <div>
        <h1 className="text-2xl font-bold md:text-[28px]">نسخه‌ی {formatNumber(v.number)}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
          <PurposeBadge purpose={v.purpose} />
          <span>منتشرشده در {formatJalaliDateTime(new Date(v.publishedAt))}{v.publishedBy ? `، ${v.publishedBy.fullName}` : ''}</span>
        </div>
      </div>
      <Card className="flex items-start gap-3 p-4">
        <Lock className="mt-0.5 size-5 shrink-0 text-muted" aria-hidden />
        <div className="text-[14.5px] leading-7">
          <div className="font-semibold text-text-strong">این نسخه ثابت است</div>
          <p className="text-muted">{v.note ? `یادداشت: ${v.note}` : 'برای تغییر، پیش‌نویس قالب را ویرایش و نسخه‌ی تازه منتشر کنید.'}</p>
        </div>
      </Card>
      <VersionView definition={v.definition} />
    </div>
  );
}
