import { z } from 'zod';
import type { PersonRef } from './admin-programs.js';
import type { TaskAwaitingReview } from './tasks.js';
import { YMD } from './jalali.js';

/**
 * Acceleration roadmap (6.1, P-42). An admin defines the program's roadmap template: phases with their
 * objectives, expected deliverables and milestones (Admin spec §4.3 D). When a company is accepted it gets
 * its own copy, which the program's coaches adjust (Coach spec §3.4 A–B); every change is kept with who,
 * when and why. The company follows its roadmap read-only in «برنامه و آموزش» (Company spec §13.3 A).
 */

export const ROADMAP_MAX_PHASES = 12;
export const ROADMAP_MAX_ITEMS = 15;

const ymd = z.string().regex(YMD, 'تاریخ معتبر نیست.');
const optionalYmd = z.union([ymd, z.literal(''), z.null()]).optional().transform((v) => (v ? v : null));
const text = (label: string, min: number, max: number) =>
  z.string().trim().min(min, `${label} دست‌کم ${min} نویسه است.`).max(max, `${label} حداکثر ${max} نویسه است.`);
const optionalText = (label: string, max: number) => z.string().trim().max(max, `${label} حداکثر ${max} نویسه است.`).optional().default('');
const lines = (label: string) =>
  z
    .array(z.string().trim().max(300, `هر ${label} حداکثر ۳۰۰ نویسه است.`))
    .max(ROADMAP_MAX_ITEMS, `حداکثر ${ROADMAP_MAX_ITEMS} ${label}.`)
    .optional()
    .default([])
    .transform((xs) => xs.filter((x) => x.length > 0));
const dates = <T extends { startsOn: string | null; endsOn: string | null }>(v: T, ctx: z.RefinementCtx) => {
  if (v.startsOn && v.endsOn && v.endsOn < v.startsOn) ctx.addIssue({ code: 'custom', path: ['endsOn'], message: 'پایان فاز باید بعد از شروع آن باشد.' });
};

// ─── Program template (admin) ────────────────────────────────────────────────

export const templateMilestoneSchema = z.object({ title: text('عنوان نقطه‌ی عطف', 3, 200), dueOn: optionalYmd });
export const templatePhaseSchema = z
  .object({
    title: text('عنوان فاز', 3, 120),
    description: optionalText('توضیح فاز', 1500),
    objectives: lines('هدف'),
    deliverables: lines('تحویلی'),
    milestones: z.array(templateMilestoneSchema).max(ROADMAP_MAX_ITEMS, `حداکثر ${ROADMAP_MAX_ITEMS} نقطه‌ی عطف.`).optional().default([]),
    startsOn: optionalYmd,
    endsOn: optionalYmd,
  })
  .superRefine(dates);
export const programRoadmapSchema = z.object({
  phases: z.array(templatePhaseSchema).max(ROADMAP_MAX_PHASES, `حداکثر ${ROADMAP_MAX_PHASES} فاز.`),
  /** Version of the template the edit was based on ('' when there was none). */
  version: z.string().max(40),
});
export type TemplatePhaseInput = z.input<typeof templatePhaseSchema>;
export type TemplatePhase = z.output<typeof templatePhaseSchema>;
export type ProgramRoadmapInput = z.input<typeof programRoadmapSchema>;

export interface ProgramRoadmapView {
  programId: string;
  programTitle: string;
  programStartsOn: string | null;
  programEndsOn: string | null;
  editable: boolean;
  version: string;
  phases: TemplatePhase[];
  /** Companies that already have their own roadmap; template changes do not reach them (P-42). */
  companyRoadmaps: number;
}

/** What a registered or applicant company may see of the program's path (Company spec §13.3, Level 1–2). */
export interface RoadmapPreview {
  programTitle: string;
  phases: { title: string; objectives: string[] }[];
}

// ─── A company's roadmap ─────────────────────────────────────────────────────

export type RoadmapPhaseState = 'done' | 'current' | 'upcoming';
export const ROADMAP_PHASE_STATE_LABELS: Record<RoadmapPhaseState, string> = { done: 'انجام شد', current: 'فاز فعلی', upcoming: 'پیش رو' };

export interface RoadmapObjectiveView {
  id: string;
  title: string;
  outcome: string;
  achievedAt: string | null;
}
export interface RoadmapMilestoneView {
  id: string;
  title: string;
  dueOn: string | null;
  achievedAt: string | null;
  /** Past its due date and not achieved (Tehran calendar day). */
  overdue: boolean;
}
export interface RoadmapPhaseView {
  id: string;
  title: string;
  description: string;
  deliverables: string[];
  startsOn: string | null;
  endsOn: string | null;
  state: RoadmapPhaseState;
  objectives: RoadmapObjectiveView[];
  milestones: RoadmapMilestoneView[];
}
export interface RoadmapProgress {
  objectives: { done: number; total: number };
  milestones: { done: number; total: number; overdue: number };
  /** Next milestone that is not achieved, by due date. */
  next: { title: string; dueOn: string | null; phase: string } | null;
}
export interface CompanyRoadmapView {
  id: string;
  programTitle: string;
  currentPhaseId: string | null;
  phases: RoadmapPhaseView[];
  progress: RoadmapProgress;
  updatedAt: string;
}

export interface RoadmapChangeView {
  id: string;
  summary: string;
  reason: string | null;
  by: PersonRef | null;
  at: string;
}
/** The coach's view: the roadmap (or null until it exists), its history and whether it can be changed. */
export interface StaffRoadmapView {
  companyId: string;
  companyName: string;
  programId: string;
  programTitle: string;
  roadmap: CompanyRoadmapView | null;
  /** The program has a template the roadmap can start from. */
  templatePhases: number;
  changes: RoadmapChangeView[];
  editable: boolean;
  /** Participant (active) or graduated (read-only). */
  graduated: boolean;
}

/** Coach › Monitoring list row. */
export interface MonitoringRow {
  companyId: string;
  companyName: string;
  programId: string;
  programTitle: string;
  graduated: boolean;
  currentPhase: string | null;
  progress: RoadmapProgress | null;
  updatedAt: string | null;
  /** Task submissions waiting for a coach (6.1b). */
  awaitingReview: number;
  /** Tasks past their due date while the company still owes work. */
  overdueTasks: number;
  /** Report periods past their due day and not sent (P-44). */
  overdueReports: number;
  /** Lessons done of all lessons in the program's published courses (P-46). */
  learning: { done: number; lessons: number };
  /** Open issues the coaching team recorded (6.5c, P-55). */
  openIssues: number;
}
export interface MonitoringPage {
  rows: MonitoringRow[];
  /** Newest submissions waiting for review in the coach's programs (6.1b). */
  awaitingReview: TaskAwaitingReview[];
  programs: { id: string; title: string }[];
}
export const monitoringQuerySchema = z.object({
  q: z.string().trim().max(80).optional().default(''),
  program: z.union([z.uuid(), z.literal('')]).optional().default(''),
});

// ─── Coach edits ─────────────────────────────────────────────────────────────

const reason = z.string().trim().max(500, 'دلیل حداکثر ۵۰۰ نویسه است.').optional().default('');
const requiredReason = z.string().trim().min(5, 'دلیل این تغییر را بنویسید (دست‌کم ۵ نویسه).').max(500, 'دلیل حداکثر ۵۰۰ نویسه است.');
const phaseFields = {
  title: text('عنوان فاز', 3, 120),
  description: optionalText('توضیح فاز', 1500),
  deliverables: lines('تحویلی'),
  startsOn: optionalYmd,
  endsOn: optionalYmd,
};

export const roadmapOpSchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('start') }),
  z.object({ op: z.literal('phase.add'), ...phaseFields, reason }).superRefine(dates),
  z.object({ op: z.literal('phase.update'), phaseId: z.uuid(), ...phaseFields, reason }).superRefine(dates),
  z.object({ op: z.literal('phase.remove'), phaseId: z.uuid(), reason: requiredReason }),
  z.object({ op: z.literal('phase.move'), phaseId: z.uuid(), direction: z.enum(['up', 'down']) }),
  z.object({ op: z.literal('phase.current'), phaseId: z.uuid(), reason }),
  z.object({ op: z.literal('objective.add'), phaseId: z.uuid(), title: text('هدف', 3, 300), outcome: optionalText('نتیجه‌ی مورد انتظار', 1000), reason }),
  z.object({ op: z.literal('objective.update'), objectiveId: z.uuid(), title: text('هدف', 3, 300), outcome: optionalText('نتیجه‌ی مورد انتظار', 1000), reason }),
  z.object({ op: z.literal('objective.remove'), objectiveId: z.uuid(), reason: requiredReason }),
  z.object({ op: z.literal('objective.achieved'), objectiveId: z.uuid(), achieved: z.boolean() }),
  z.object({ op: z.literal('milestone.add'), phaseId: z.uuid(), title: text('عنوان نقطه‌ی عطف', 3, 200), dueOn: optionalYmd, reason }),
  z.object({ op: z.literal('milestone.update'), milestoneId: z.uuid(), title: text('عنوان نقطه‌ی عطف', 3, 200), dueOn: optionalYmd, reason }),
  z.object({ op: z.literal('milestone.remove'), milestoneId: z.uuid(), reason: requiredReason }),
  z.object({ op: z.literal('milestone.achieved'), milestoneId: z.uuid(), achieved: z.boolean() }),
]);
export const roadmapEditSchema = z.object({
  /** The roadmap's updatedAt the edit was based on ('' before it exists). */
  version: z.string().max(40),
  change: roadmapOpSchema,
});
export type RoadmapOp = z.output<typeof roadmapOpSchema>;
export type RoadmapOpInput = z.input<typeof roadmapOpSchema>;
export type RoadmapEditInput = z.input<typeof roadmapEditSchema>;

/** Progress of a roadmap: achieved objectives and milestones, overdue count and the next milestone. */
export function roadmapProgress(phases: RoadmapPhaseView[]): RoadmapProgress {
  const objectives = phases.flatMap((p) => p.objectives);
  const milestones = phases.flatMap((p) => p.milestones.map((m) => ({ ...m, phase: p.title })));
  const open = milestones.filter((m) => !m.achievedAt).sort((a, b) => (a.dueOn ?? '9999').localeCompare(b.dueOn ?? '9999'));
  return {
    objectives: { done: objectives.filter((o) => o.achievedAt).length, total: objectives.length },
    milestones: { done: milestones.length - open.length, total: milestones.length, overdue: open.filter((m) => m.overdue).length },
    next: open[0] ? { title: open[0].title, dueOn: open[0].dueOn, phase: open[0].phase } : null,
  };
}

/** Company › «برنامه و آموزش» › roadmap (Company spec §13.3 A). */
export interface CompanyProgramView {
  /** preview: registered/applicant (template preview only); active: participant; archived: graduated (read-only). */
  state: 'preview' | 'active' | 'archived';
  program: { id: string; title: string; startsOn: string | null; endsOn: string | null } | null;
  preview: RoadmapPreview | null;
  roadmap: CompanyRoadmapView | null;
}
