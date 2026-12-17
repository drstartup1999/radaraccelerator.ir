import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import { CONTENT_BASE, ContentHeader, FilterChips } from '@/components/admin/content/bits';
import { Inbox } from '@/components/admin/content/inbox';
import { SearchBox } from '@/components/admin/content/search-box';
import { requireModule } from '@/components/workspace/workspace-route';
import { getAdminMessages } from '@/lib/server-api';

export const metadata: Metadata = { title: 'پیام‌های تماس' };

const BASE = `${CONTENT_BASE}/messages`;
const FILTERS = [
  { key: 'open', label: 'بی‌پاسخ' },
  { key: 'new', label: 'تازه' },
  { key: 'answered', label: 'پاسخ داده شد' },
  { key: 'archived', label: 'بایگانی' },
  { key: 'all', label: 'همه' },
] as const;

type Search = { q?: string; status?: string; page?: string };

export default async function MessagesPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { me } = await requireModule('admin', 'admin.content');
  const sp = await searchParams;
  const status = sp.status ?? 'open';
  const page = Math.max(1, Number.parseInt(sp.page ?? '1', 10) || 1);
  const data = await getAdminMessages({ q: sp.q, status, page }).catch(() => null);
  const href = (next: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    const merged = { q: sp.q, status: sp.status, ...next };
    for (const [k, v] of Object.entries(merged)) if (v && !(k === 'status' && v === 'open') && !(k === 'page' && v === '1')) q.set(k, v);
    return q.size ? `${BASE}?${q}` : BASE;
  };
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  return (
    <div className="space-y-6">
      <ContentHeader title="وب‌سایت و محتوا" subtitle="پیام‌هایی که از فرم «تماس با ما» در سایت فرستاده شده‌اند." current="messages" newMessages={data?.counts.new} />
      <div className="flex flex-wrap items-center gap-3">
        <FilterChips label="وضعیت پیام" items={FILTERS.map((f) => ({ href: href({ status: f.key, page: undefined }), label: f.label, count: data?.counts[f.key], current: status === f.key }))} />
        <div className="min-w-[240px] flex-1 sm:max-w-sm sm:ms-auto">
          <SearchBox label="جست‌وجوی پیام" placeholder="نام، ایمیل، موبایل یا متن" />
        </div>
      </div>
      {data ? (
        <Inbox
          key={`${status}-${sp.q ?? ''}-${page}`}
          data={data}
          canManage={me.adminPermissions.includes('content.manage')}
          filtered={!!sp.q || status !== 'open'}
          prev={page > 1 ? href({ page: String(page - 1) }) : null}
          next={page < pages ? href({ page: String(page + 1) }) : null}
        />
      ) : (
        <Card role="alert" className="px-6 py-14 text-center"><div className="font-semibold text-text-strong">پیام‌ها بارگذاری نشد</div><p className="mt-1 text-sm text-muted">اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p></Card>
      )}
    </div>
  );
}
