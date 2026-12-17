import { CONTENT_BLOCK_KEYS, CONTENT_BLOCK_META, type ContentBlockKey } from '@radar/contracts';
import { Card } from '@radar/ui';
import { ExternalLink } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BlockEditor } from '@/components/admin/content/block-editor';
import { CONTENT_BASE, pageEditHref } from '@/components/admin/content/bits';
import { BackLink } from '@/components/admin/users/bits';
import { requireModule } from '@/components/workspace/workspace-route';
import { formatJalaliDateTime, formatNumber } from '@/lib/format';
import { getContentBlock } from '@/lib/server-api';

export const metadata: Metadata = { title: 'ویرایش صفحه' };

export default async function EditBlockPage({ params, searchParams }: { params: Promise<{ key: string }>; searchParams: Promise<{ version?: string }> }) {
  const { me } = await requireModule('admin', 'admin.content');
  const [{ key }, sp] = await Promise.all([params, searchParams]);
  if (!(CONTENT_BLOCK_KEYS as string[]).includes(key)) notFound();
  const asked = Number.parseInt(sp.version ?? '', 10);
  const block = await getContentBlock(key as ContentBlockKey, Number.isFinite(asked) ? asked : undefined);
  if (!block) notFound();
  const viewing = Number.isFinite(asked) && asked !== block.version ? asked : null;
  const meta = CONTENT_BLOCK_META[block.key];
  const canManage = me.adminPermissions.includes('content.manage');
  return (
    <div className="space-y-6">
      <BackLink href={CONTENT_BASE}>وب‌سایت و محتوا</BackLink>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold md:text-[28px]">{meta.label}</h1>
          <p className="mt-1 text-muted">{meta.hint}</p>
        </div>
        {meta.path ? (
          <a href={meta.path} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-link hover:underline">
            دیدن صفحه در سایت <ExternalLink className="size-3.5" aria-hidden />
          </a>
        ) : null}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <BlockEditor key={`${block.version}-${viewing ?? 'current'}`} block={block} canManage={canManage} viewingVersion={viewing} />
        </div>
        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Card className="p-5">
            <h2 className="font-semibold">نسخه‌ها</h2>
            {block.versions.length ? (
              <ol className="mt-3 space-y-1">
                {block.versions.map((v) => {
                  const current = v.version === block.version;
                  const open = (viewing ?? block.version) === v.version;
                  return (
                    <li key={v.version}>
                      <Link
                        href={current ? pageEditHref(block.key) : `${pageEditHref(block.key)}?version=${v.version}`}
                        aria-current={open ? 'true' : undefined}
                        className={`flex items-center justify-between gap-3 rounded-control px-3 py-2 text-sm ${open ? 'bg-primary-soft' : 'hover:bg-surface-2'}`}
                      >
                        <span>
                          <span className="font-medium text-text-strong">{`نسخه‌ی ${formatNumber(v.version)}`}</span>
                          <span className="block text-xs text-muted">{`${formatJalaliDateTime(new Date(v.createdAt))}${v.createdBy ? ` · ${v.createdBy.fullName}` : ''}`}</span>
                        </span>
                        {current ? <span className="rounded-full bg-success-soft px-2 py-0.5 text-xs text-success">فعلی</span> : null}
                      </Link>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="mt-2 text-sm text-muted">هنوز نسخه‌ای منتشر نشده است. سایت متن پیش‌فرض [جای‌گذار] را نشان می‌دهد.</p>
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}
