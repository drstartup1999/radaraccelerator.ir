import { PROGRAM_STEPS, type ProgramStep } from '@radar/contracts';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { programHref } from '@/components/admin/programs/bits';
import { ProgramWizard } from '@/components/admin/programs/wizard';
import { requireModule } from '@/components/workspace/workspace-route';
import { getAdminProgram, getAdmissionSetup, getStaffCandidates } from '@/lib/server-api';

export const metadata: Metadata = { title: 'تنظیم برنامه' };

export default async function ProgramSetupPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ step?: string }> }) {
  const { me } = await requireModule('admin', 'admin.programs');
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const step: ProgramStep = (PROGRAM_STEPS as readonly string[]).includes(sp.step ?? '') ? (sp.step as ProgramStep) : 'general';
  const [program, candidates, admission] = await Promise.all([
    getAdminProgram(id),
    step === 'staff' ? getStaffCandidates().catch(() => []) : Promise.resolve([]),
    getAdmissionSetup(id).catch(() => null),
  ]);
  if (!program) notFound();
  // Read-only viewers and archived programs see the management page instead of the builder.
  if (!me.adminPermissions.includes('programs.manage') || program.status === 'archived') redirect(programHref(program.id));
  return <ProgramWizard program={program} step={step} candidates={candidates} admission={admission} />;
}
