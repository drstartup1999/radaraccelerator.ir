import { APPLICANT_STANDING_LABELS, type ApplicantStanding } from '@radar/contracts';
import { Badge } from '@radar/ui';
import { PROGRAMS_BASE } from '@/components/admin/programs/bits';

export const applicantsHref = (programId: string) => `${PROGRAMS_BASE}/${programId}/applicants`;
export const applicantHref = (programId: string, applicationId: string) => `${applicantsHref(programId)}/${applicationId}`;
export const adminFileBase = (programId: string, applicationId: string) => `/api/admin/programs/${programId}/applicants/${applicationId}/files`;

const TONE: Record<ApplicantStanding, 'neutral' | 'primary' | 'warning' | 'success'> = { in_progress: 'neutral', held: 'warning', council: 'primary', ready: 'success', announced: 'neutral' };

export function StandingBadge({ standing }: { standing: ApplicantStanding }) {
  return (
    <Badge tone={TONE[standing]} dot className="whitespace-nowrap">
      {APPLICANT_STANDING_LABELS[standing]}
    </Badge>
  );
}
