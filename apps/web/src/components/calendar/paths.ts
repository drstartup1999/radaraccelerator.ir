/** Calendar routes per workspace; plain module so server components can use them. */
export type CalendarKind = 'admin' | 'coach' | 'mentor' | 'council' | 'company';

export const CALENDAR_HOME: Record<CalendarKind, string> = {
  admin: '/admin/programs/calendar',
  coach: '/coach/meetings',
  mentor: '/mentor/sessions',
  council: '/council/calendar',
  company: '/workspace/communication',
};
export const CALENDAR_API: Record<CalendarKind, string> = {
  admin: '/admin/calendar',
  coach: '/coach/calendar',
  mentor: '/mentor/calendar',
  council: '/council/calendar',
  company: '/workspace/company/calendar',
};
export const EVENT_TYPES_HREF = '/admin/programs/calendar/types';

export const eventHref = (kind: CalendarKind, id: string) => `${CALENDAR_HOME[kind]}/${id}`;
export const editEventHref = (kind: CalendarKind, id: string) => `${eventHref(kind, id)}/edit`;
export const newEventHref = (kind: CalendarKind, day?: string) => `${CALENDAR_HOME[kind]}/new${day ? `?date=${day}` : ''}`;
/** Where a task shown in the calendar opens. */
export const taskHref = (kind: CalendarKind, t: { id: string; company: { id: string } }) =>
  kind === 'coach' ? `/coach/monitoring/${t.company.id}/tasks/${t.id}` : kind === 'company' ? `/workspace/tasks/${t.id}` : `/admin/companies/${t.company.id}`;
/** Meeting records (6.4d, P-52): writing happens on the meeting; the list lives beside the calendar. */
export const recordEditHref = (kind: CalendarKind, id: string) => `${eventHref(kind, id)}/record`;
export const RECORDS_HOME = { coach: '/coach/meetings/records', company: '/workspace/communication/records' } as const;
