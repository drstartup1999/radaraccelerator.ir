/** Routes of project evaluation (6.5b, P-54). Plain module so server and client components share them. */
export const COUNCIL_PROJECTS = '/council/projects';
export const councilProjectHref = (id: string) => `${COUNCIL_PROJECTS}/${id}`;
export const councilReviewHref = (reviewId: string) => `${COUNCIL_PROJECTS}/reviews/${reviewId}`;
export const coachEvaluationsHref = (companyId: string) => `/coach/monitoring/${companyId}/evaluations`;
export const coachEvaluationHref = (companyId: string, id: string) => `${coachEvaluationsHref(companyId)}/${id}`;
export const adminEvaluationsHref = (programId: string) => `/admin/programs/${programId}/evaluations`;
export const adminEvaluationHref = (programId: string, id: string) => `${adminEvaluationsHref(programId)}/${id}`;
