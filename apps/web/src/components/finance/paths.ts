/** Admin › Finance & Payments routes (7.1a). Plain module so server and client components share them. */
export const FINANCE_BASE = '/admin/finance';
export const FINANCE_PRICING = '/admin/finance/pricing';
export const FINANCE_DISCOUNTS = '/admin/finance/discounts';
export const FINANCE_SETTINGS = '/admin/finance/settings';
export const discountHref = (id: string) => `${FINANCE_DISCOUNTS}/${id}`;
