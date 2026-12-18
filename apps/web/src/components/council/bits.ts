export const COUNCIL_BASE = '/council';
export const COUNCIL_ADMISSION = `${COUNCIL_BASE}/admission`;
export const councilApplicantHref = (applicationId: string) => `${COUNCIL_ADMISSION}/${applicationId}`;
export const councilEvaluationHref = (id: string) => `${COUNCIL_ADMISSION}/evaluations/${id}`;
export const councilFileBase = (applicationId: string) => `/api/council/admission/applications/${applicationId}/files`;
export const fmtScore = (v: number) => v.toLocaleString('fa-IR', { maximumFractionDigits: 2 });
