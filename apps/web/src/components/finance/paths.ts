/** Admin › Finance & Payments routes (7.1a). Plain module so server and client components share them. */
export const FINANCE_BASE = '/admin/finance';
export const FINANCE_PRICING = '/admin/finance/pricing';
export const FINANCE_DISCOUNTS = '/admin/finance/discounts';
export const FINANCE_SETTINGS = '/admin/finance/settings';
export const discountHref = (id: string) => `${FINANCE_DISCOUNTS}/${id}`;

/** Company › Profile & Application › Purchases and payments (7.1b). */
export const COMPANY_FINANCE = '/workspace/company/finance';
export const companyBuyHref = (courseId: string) => `${COMPANY_FINANCE}/courses/${courseId}`;
export const companyOrderHref = (id: string) => `${COMPANY_FINANCE}/orders/${id}`;
export const proformaHref = (id: string) => `${companyOrderHref(id)}/proforma`;
export const invoiceHref = (id: string) => `${companyOrderHref(id)}/invoice`;
