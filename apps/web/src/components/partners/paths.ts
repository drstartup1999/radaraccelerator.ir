/** Partner directory routes (6.4b, P-50); plain module so server components can use them. */
export const COMPANY_PARTNERS = '/workspace/communication/partners';
export const companyPartnerHref = (id: string) => `${COMPANY_PARTNERS}/${id}`;
export const companyPartnerRequestHref = (id: string) => `${COMPANY_PARTNERS}/requests/${id}`;
export const ADMIN_PARTNERS = '/admin/companies/partners';
export const adminPartnerHref = (id: string) => `${ADMIN_PARTNERS}/${id}`;
export const ADMIN_PARTNER_REQUESTS = `${ADMIN_PARTNERS}/requests`;
export const adminPartnerRequestHref = (id: string) => `${ADMIN_PARTNER_REQUESTS}/${id}`;
/** Logo URLs go through the same-origin API proxy. */
export const partnerLogo = (scope: 'company' | 'admin', id: string) => (scope === 'company' ? `/api/workspace/company/partners/${id}/logo` : `/api/admin/partners/${id}/logo`);
