/** Admin › Finance & Payments routes (7.1a). Plain module so server and client components share them. */
export const FINANCE_BASE = '/admin/finance';
export const FINANCE_PRICING = '/admin/finance/pricing';
export const FINANCE_DISCOUNTS = '/admin/finance/discounts';
export const FINANCE_SETTINGS = '/admin/finance/settings';
export const discountHref = (id: string) => `${FINANCE_DISCOUNTS}/${id}`;
export const FINANCE_ORDERS = '/admin/finance/orders';
export const FINANCE_PAYMENTS = '/admin/finance/payments';
export const adminOrderHref = (id: string) => `${FINANCE_ORDERS}/${id}`;
export const companyOrdersHref = (companyId: string) => `${FINANCE_ORDERS}?company=${companyId}`;
export const FINANCE_REPORTS = '/admin/finance/reports';
export const companyReportHref = (companyId: string) => `${FINANCE_REPORTS}?company=${companyId}`;
/** The CSV download (through the same-origin API proxy) with the report's own filters. */
export const financeExportHref = (kind: string, f: { from: string; to: string; course?: string; company?: string }) => {
  const q = new URLSearchParams({ kind, from: f.from, to: f.to });
  if (f.course) q.set('course', f.course);
  if (f.company) q.set('company', f.company);
  return `/api/admin/finance/reports/export?${q}`;
};

/** Company › Profile & Application › Purchases and payments (7.1b). */
export const COMPANY_FINANCE = '/workspace/company/finance';
export const companyBuyHref = (courseId: string) => `${COMPANY_FINANCE}/courses/${courseId}`;
export const companyOrderHref = (id: string) => `${COMPANY_FINANCE}/orders/${id}`;
export const proformaHref = (id: string) => `${companyOrderHref(id)}/proforma`;
export const invoiceHref = (id: string) => `${companyOrderHref(id)}/invoice`;
