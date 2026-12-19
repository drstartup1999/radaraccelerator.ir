import type { Metadata } from 'next';
import { ImportJobPage } from '@/components/system/data';

export const metadata: Metadata = { title: 'ورود داده' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ImportJobPage id={id} />;
}
