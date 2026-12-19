import { WORKSPACE_BASE_PATH, type NotificationAudience, type NotificationView, type WorkspaceKey } from '@radar/contracts';
import { eventHref } from '@/components/calendar/paths';
import { adminTicketHref, companyTicketHref } from '@/components/support/paths';

/** Notifications (7.4a, P-69). Plain module so server and client components share it. */
export const audienceOf = (ws: WorkspaceKey): NotificationAudience => (ws === 'company' ? 'company' : 'staff');
export const notificationsHref = (ws: WorkspaceKey, q: { page?: number; unread?: boolean } = {}) => {
  const sp = new URLSearchParams();
  if (q.unread) sp.set('unread', '1');
  if (q.page && q.page > 1) sp.set('page', String(q.page));
  return `${WORKSPACE_BASE_PATH[ws]}/notifications${sp.size ? `?${sp}` : ''}`;
};

/** Where a notification opens in this workspace; null when it has no page here. */
export function notificationTarget(ws: WorkspaceKey, n: Pick<NotificationView, 'ref'>): string | null {
  const { kind, id, companyId } = n.ref;
  switch (kind) {
    case 'task':
      if (ws === 'company') return `/workspace/tasks/${id}`;
      return ws === 'coach' && companyId ? `/coach/monitoring/${companyId}/tasks/${id}` : null;
    case 'report':
      if (ws === 'company') return '/workspace/tasks/reports';
      return ws === 'coach' && companyId ? `/coach/monitoring/${companyId}/reports` : null;
    case 'event':
      return eventHref(ws, id);
    case 'ticket':
      return ws === 'company' ? companyTicketHref(id) : ws === 'admin' ? adminTicketHref(id) : null;
    case 'order':
      return ws === 'company' ? `/workspace/company/finance/orders/${id}` : null;
    case 'application':
      return ws === 'company' ? '/workspace/company/application' : null;
    case 'announcement':
      return ws === 'company' ? '/workspace/communication/announcements' : null;
    case 'evaluation':
      return ws === 'coach' ? '/coach/admission' : ws === 'mentor' ? '/mentor/evaluations' : ws === 'council' ? `/council/admission/${id}` : null;
    default:
      return null;
  }
}
