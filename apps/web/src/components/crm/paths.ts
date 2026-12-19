/** Internal CRM routes (7.3d, P-65); plain module so server components can use them. */
export type CrmWorkspace = 'admin' | 'coach';
export const crmBase = (ws: CrmWorkspace) => (ws === 'admin' ? '/admin/companies/crm' : '/coach/companies/crm');
export const crmHref = (ws: CrmWorkspace, id: string) => `${crmBase(ws)}/${id}`;
export const crmNewHref = (ws: CrmWorkspace) => `${crmBase(ws)}/new`;
/** API prefix (through the same-origin /api proxy on the client). */
export const crmApi = (ws: CrmWorkspace) => (ws === 'admin' ? '/admin/crm' : '/coach/crm');
export const crmFileHref = (ws: CrmWorkspace, id: string, fileId: string) => `/api${crmApi(ws)}/${id}/files/${fileId}`;
