/** Task routes; plain functions so server components can use them (bits.tsx is a client module). */
export const COMPANY_TASKS = '/workspace/tasks';
export const companyTaskHref = (id: string) => `${COMPANY_TASKS}/${id}`;
export const coachTasksHref = (companyId: string) => `/coach/monitoring/${companyId}/tasks`;
export const coachTaskHref = (companyId: string, id: string) => `${coachTasksHref(companyId)}/${id}`;
export const companyFileHref = (id: string) => `/api/workspace/company/files/${id}`;
