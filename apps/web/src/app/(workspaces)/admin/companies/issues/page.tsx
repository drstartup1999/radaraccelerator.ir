import type { Metadata } from 'next';
import { AdminIssuesPage, type AdminIssueSearch } from '@/components/issues/admin-issues';

export const metadata: Metadata = { title: 'مشکلات و ریسک‌ها' };

export default async function Page({ searchParams }: { searchParams: Promise<AdminIssueSearch> }) {
  return <AdminIssuesPage search={await searchParams} />;
}
