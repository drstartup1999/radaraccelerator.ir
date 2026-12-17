import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ProgramWizard } from '@/components/admin/programs/wizard';
import { requireModule } from '@/components/workspace/workspace-route';

export const metadata: Metadata = { title: 'برنامه‌ی جدید' };

export default async function NewProgramPage() {
  const { me } = await requireModule('admin', 'admin.programs');
  if (!me.adminPermissions.includes('programs.manage')) notFound();
  return <ProgramWizard program={null} step="general" candidates={[]} />;
}
