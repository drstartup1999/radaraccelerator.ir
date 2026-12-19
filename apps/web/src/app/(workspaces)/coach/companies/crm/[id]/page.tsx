import type { Metadata } from 'next';
import { CrmRecordPage } from '@/components/crm/pages';

export const metadata: Metadata = { title: 'CRM داخلی' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <CrmRecordPage ws="coach" id={(await params).id} />;
}
