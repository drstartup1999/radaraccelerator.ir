import { z } from 'zod';
import type { NamedRef } from './calendar.js';
import { YMD } from './jalali.js';

/**
 * Meeting records and agreed action items (6.4d, P-52; Coach §3.5 C, Company §13.5 E–F).
 * A record belongs to one past company meeting in the unified calendar. The coaching team writes it;
 * the company sees the summary, decisions and actions once it is shared, never the internal notes.
 */

export const MEETING_RECORD_LIMITS = { summaryMin: 10, summaryMax: 6000, decisionsMax: 4000, notesMax: 4000, actionsMax: 30, actionTitleMax: 300, pendingDays: 60 } as const;

const fa = (n: number) => n.toLocaleString('fa-IR');
const optionalText = (label: string, max: number) => z.string().trim().max(max, `${label} حداکثر ${fa(max)} نویسه است.`).optional().default('');
const optionalYmd = z.union([z.string().regex(YMD, 'تاریخ معتبر نیست.'), z.literal(''), z.null()]).optional().transform((v) => (v ? v : null));
const optionalId = z.union([z.uuid(), z.literal(''), z.null()]).optional().transform((v) => (v ? v : null));

export const MEETING_ACTION_OWNERS = ['company', 'team'] as const;
export type MeetingActionOwner = (typeof MEETING_ACTION_OWNERS)[number];
export const MEETING_ACTION_OWNER_LABELS: Record<MeetingActionOwner, string> = { company: 'شرکت', team: 'تیم شتاب‌دهنده' };

export const MEETING_ACTION_STATUSES = ['open', 'done', 'cancelled'] as const;
export type MeetingActionStatus = (typeof MEETING_ACTION_STATUSES)[number];
export const MEETING_ACTION_STATUS_LABELS: Record<MeetingActionStatus, string> = { open: 'باز', done: 'انجام شد', cancelled: 'لغو شد' };

export const meetingActionInputSchema = z.object({
  /** Kept for an action already saved; missing for a new one. */
  id: optionalId,
  title: z.string().trim().min(3, 'شرح اقدام دست‌کم ۳ نویسه است.').max(MEETING_RECORD_LIMITS.actionTitleMax, `شرح اقدام حداکثر ${fa(MEETING_RECORD_LIMITS.actionTitleMax)} نویسه است.`),
  owner: z.enum(MEETING_ACTION_OWNERS, 'مسئول را انتخاب کنید.'),
  /** A member of the company (owner company) or a staff member (owner team); empty = the side as a whole. */
  ownerUserId: optionalId,
  dueOn: optionalYmd,
});
export type MeetingActionInput = z.output<typeof meetingActionInputSchema>;

export const meetingRecordSaveSchema = z.object({
  summary: z
    .string()
    .trim()
    .min(MEETING_RECORD_LIMITS.summaryMin, `خلاصه و صورت‌جلسه دست‌کم ${fa(MEETING_RECORD_LIMITS.summaryMin)} نویسه است.`)
    .max(MEETING_RECORD_LIMITS.summaryMax, `خلاصه و صورت‌جلسه حداکثر ${fa(MEETING_RECORD_LIMITS.summaryMax)} نویسه است.`),
  decisions: optionalText('تصمیم‌ها و نتیجه‌ها', MEETING_RECORD_LIMITS.decisionsMax),
  internalNotes: optionalText('یادداشت داخلی', MEETING_RECORD_LIMITS.notesMax),
  actions: z.array(meetingActionInputSchema).max(MEETING_RECORD_LIMITS.actionsMax, `حداکثر ${fa(MEETING_RECORD_LIMITS.actionsMax)} اقدام.`).optional().default([]),
  /** Share with the company now. Once shared, a record stays shared. */
  share: z.boolean().optional().default(false),
  /** null for a new record. */
  version: z.number().int().nullable().optional().default(null),
});
export type MeetingRecordSave = z.output<typeof meetingRecordSaveSchema>;

export const meetingActionStatusSchema = z.object({ done: z.boolean() });

export interface MeetingAction {
  id: string;
  title: string;
  owner: MeetingActionOwner;
  ownerUser: NamedRef | null;
  dueOn: string | null;
  status: MeetingActionStatus;
  overdue: boolean;
  doneBy: string | null;
  doneAt: string | null;
  canToggle: boolean;
}

export interface MeetingRecordView {
  eventId: string;
  shared: boolean;
  sharedAt: string | null;
  summary: string;
  decisions: string;
  /** Empty for the company. */
  internalNotes: string;
  actions: MeetingAction[];
  author: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
  version: number;
}

/** What the event page needs: the record (if any), whether the viewer may write it, and the people actions can name. */
export interface MeetingRecordState {
  record: MeetingRecordView | null;
  canRecord: boolean;
  /** Why the meeting takes no record, for staff (e.g. not held yet); null when it can take one. */
  blocked: string | null;
  owners: { company: NamedRef[]; team: NamedRef[] };
}

export interface MeetingRecordRow {
  event: { id: string; title: string; startsAt: string };
  company: NamedRef | null;
  program: NamedRef | null;
  shared: boolean;
  actions: number;
  openActions: number;
  overdueActions: number;
  updatedAt: string;
}

export interface MeetingActionRow extends MeetingAction {
  event: { id: string; title: string; startsAt: string };
  company: NamedRef | null;
}

export interface MeetingRecordsView {
  records: MeetingRecordRow[];
  /** Staff only: held company meetings of the last 60 days that the viewer can record and that have no record yet. */
  pending: { id: string; title: string; startsAt: string; company: NamedRef | null }[];
  /** Open actions, earliest deadline first. */
  actions: MeetingActionRow[];
}

export function meetingActionOverdue(status: MeetingActionStatus, dueOn: string | null, today: string): boolean {
  return status === 'open' && !!dueOn && dueOn < today;
}
