/** Support & ticketing routes (7.2a). Plain module so server and client components share them. */
export const COMPANY_SUPPORT = '/workspace/support';
export const COMPANY_SUPPORT_NEW = '/workspace/support/new';
export const companyTicketHref = (id: string) => `${COMPANY_SUPPORT}/${id}`;
export const companyTicketFileHref = (id: string, fileId: string) => `/api/workspace/company/support/${id}/files/${fileId}`;

export const ADMIN_SUPPORT = '/admin/support';
export const adminTicketHref = (id: string) => `${ADMIN_SUPPORT}/${id}`;
export const adminTicketFileHref = (id: string, fileId: string) => `/api/admin/support/tickets/${id}/files/${fileId}`;
export const ADMIN_SUPPORT_REPORT = '/admin/support/report';
export const ADMIN_SUPPORT_RESPONSES = '/admin/support/responses';
export const ADMIN_SUPPORT_CATEGORIES = '/admin/support/categories';
export const ADMIN_SUPPORT_HOURS = '/admin/support/hours';
/** Notifications management (7.4b, P-70). */
export const ADMIN_NOTIFICATIONS = '/admin/support/notifications';
export const ADMIN_NOTIFICATION_HISTORY = '/admin/support/notifications/history';
export const notificationHistoryHref = (q: { type?: string; page?: number }) => {
  const sp = new URLSearchParams();
  if (q.type) sp.set('type', q.type);
  if (q.page && q.page > 1) sp.set('page', String(q.page));
  return sp.size ? `${ADMIN_NOTIFICATION_HISTORY}?${sp}` : ADMIN_NOTIFICATION_HISTORY;
};
export const ADMIN_ANNOUNCEMENTS = '/admin/support/announcements';
