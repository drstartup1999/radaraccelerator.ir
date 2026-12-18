import { z } from 'zod';
import { DOCUMENT_FILE_KINDS, MAX_UPLOAD_MB, type FileKind, type FileMeta } from './files.js';

// ── Learning center (Company spec §13.3 B/C, Admin spec §4.3 C and §4.4, Files spec §6–7; 6.2a, P-45) ──

export const LEARNING_LIMITS = {
  titleMax: 120,
  summaryMax: 600,
  objectivesMax: 10,
  objectiveMax: 200,
  programsMax: 50,
  lessonsMax: 60,
  bodyMax: 20000,
  resourcesPerLesson: 10,
  minutesMax: 600,
  categoryMax: 60,
  descriptionMax: 600,
} as const;

/** The library stores office documents and images up to the usual ceiling, and videos up to VIDEO_MAX_MB. */
export const LIBRARY_KINDS: readonly FileKind[] = [...DOCUMENT_FILE_KINDS, 'video'];
export const LIBRARY_DOC_MAX_MB = MAX_UPLOAD_MB;
export const VIDEO_MAX_MB = 200;

export const COURSE_STATUSES = ['draft', 'published', 'archived'] as const;
export type CourseStatus = (typeof COURSE_STATUSES)[number];
export const COURSE_STATUS_LABELS: Record<CourseStatus, string> = { draft: 'پیش‌نویس', published: 'منتشرشده', archived: 'بایگانی' };

const text = (max: number, label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} را وارد کنید.`)
    .max(max, `${label} حداکثر ${max.toLocaleString('fa-IR')} نویسه است.`);
const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} حداکثر ${max.toLocaleString('fa-IR')} نویسه است.`)
    .transform((v) => (v ? v : null))
    .nullable();
const uuid = z.string().uuid();

// ── Library ──────────────────────────────────────────────────────────────────

export const libraryResourceSchema = z.object({
  title: text(LEARNING_LIMITS.titleMax, 'عنوان'),
  description: optionalText(LEARNING_LIMITS.descriptionMax, 'توضیح'),
  category: text(LEARNING_LIMITS.categoryMax, 'دسته'),
  available: z.boolean(),
});
export type LibraryResourceInput = z.input<typeof libraryResourceSchema>;

export interface ResourceUsage {
  courseId: string;
  courseTitle: string;
  lessonId: string;
  lessonTitle: string;
}

export interface LibraryResourceView {
  id: string;
  title: string;
  description: string | null;
  category: string;
  available: boolean;
  file: FileMeta;
  usage: ResourceUsage[];
  createdAt: string;
  updatedAt: string;
}

export interface LibraryView {
  editable: boolean;
  resources: LibraryResourceView[];
  categories: string[];
}

/** What a lesson editor may pick from the library. */
export interface LibraryPick {
  id: string;
  title: string;
  category: string;
  kind: FileKind;
  size: number;
  available: boolean;
}

// ── Courses (admin) ──────────────────────────────────────────────────────────

export const courseInfoSchema = z.object({
  title: text(LEARNING_LIMITS.titleMax, 'عنوان دوره'),
  summary: text(LEARNING_LIMITS.summaryMax, 'معرفی دوره'),
  objectives: z.array(text(LEARNING_LIMITS.objectiveMax, 'هدف')).max(LEARNING_LIMITS.objectivesMax, `حداکثر ${LEARNING_LIMITS.objectivesMax.toLocaleString('fa-IR')} هدف.`),
  status: z.enum(COURSE_STATUSES),
  programIds: z.array(uuid).max(LEARNING_LIMITS.programsMax),
  /** null when creating; the version the editor saw when updating (stale → 409). */
  version: z.number().int().min(0).nullable(),
});
export type CourseInfoInput = z.input<typeof courseInfoSchema>;

export const lessonInputSchema = z
  .object({
    /** null for a new lesson. */
    id: uuid.nullable(),
    title: text(LEARNING_LIMITS.titleMax, 'عنوان درس'),
    body: z.string().trim().max(LEARNING_LIMITS.bodyMax, `متن درس حداکثر ${LEARNING_LIMITS.bodyMax.toLocaleString('fa-IR')} نویسه است.`),
    videoResourceId: uuid.nullable(),
    resourceIds: z.array(uuid).max(LEARNING_LIMITS.resourcesPerLesson, `حداکثر ${LEARNING_LIMITS.resourcesPerLesson.toLocaleString('fa-IR')} منبع برای هر درس.`),
    minutes: z.number().int().min(1, 'مدت باید دست‌کم ۱ دقیقه باشد.').max(LEARNING_LIMITS.minutesMax).nullable(),
  })
  .superRefine((l, ctx) => {
    if (!l.body && !l.videoResourceId && !l.resourceIds.length) ctx.addIssue({ code: 'custom', path: ['body'], message: 'درس باید متن، ویدئو یا دست‌کم یک منبع داشته باشد.' });
    if (new Set(l.resourceIds).size !== l.resourceIds.length) ctx.addIssue({ code: 'custom', path: ['resourceIds'], message: 'یک منبع دو بار انتخاب شده است.' });
  });
export type LessonInput = z.input<typeof lessonInputSchema>;

export const courseLessonsSchema = z.object({
  lessons: z.array(lessonInputSchema).max(LEARNING_LIMITS.lessonsMax, `حداکثر ${LEARNING_LIMITS.lessonsMax.toLocaleString('fa-IR')} درس.`),
  version: z.number().int().min(0),
});
export type CourseLessonsInput = z.input<typeof courseLessonsSchema>;

export interface AdminCourseRow {
  id: string;
  title: string;
  status: CourseStatus;
  lessons: number;
  programs: { id: string; title: string }[];
  updatedAt: string;
}

export interface AdminCoursesView {
  editable: boolean;
  courses: AdminCourseRow[];
  /** Programs a new course can be assigned to. */
  programs: { id: string; title: string }[];
}

export interface AdminLesson {
  id: string;
  title: string;
  body: string;
  minutes: number | null;
  videoResourceId: string | null;
  resourceIds: string[];
  /** Companies that marked it done; a lesson with completions is archived, never deleted, when removed. */
  completions: number;
}

export interface AdminCourseView {
  id: string;
  title: string;
  summary: string;
  objectives: string[];
  status: CourseStatus;
  programIds: string[];
  version: number;
  editable: boolean;
  lessons: AdminLesson[];
  programs: { id: string; title: string }[];
  library: LibraryPick[];
  /** Companies of assigned programs that started or finished the course. */
  learners: { started: number; completed: number };
  updatedAt: string;
}

// ── Company ──────────────────────────────────────────────────────────────────

export type LearningState = 'preview' | 'active' | 'archived';
export type CourseProgressStatus = 'not_started' | 'in_progress' | 'completed';
export const COURSE_PROGRESS_LABELS: Record<CourseProgressStatus, string> = { not_started: 'شروع نشده', in_progress: 'در حال یادگیری', completed: 'تکمیل‌شده' };

export interface CourseCard {
  id: string;
  title: string;
  summary: string;
  lessons: number;
  done: number;
  minutes: number;
  hasVideo: boolean;
  status: CourseProgressStatus;
  /** The first lesson not done yet, else the first lesson. null in preview. */
  nextLessonId: string | null;
}

export interface CompanyLearningView {
  state: LearningState;
  programTitle: string | null;
  courses: CourseCard[];
  totals: { courses: number; completed: number; lessons: number; done: number };
  resources: number;
}

export interface LessonRow {
  id: string;
  title: string;
  minutes: number | null;
  hasVideo: boolean;
  resources: number;
  done: { at: string; by: string } | null;
}

export interface CompanyCourseView {
  state: LearningState;
  programTitle: string | null;
  course: { id: string; title: string; summary: string; objectives: string[] };
  lessons: LessonRow[];
  done: number;
  status: CourseProgressStatus;
  nextLessonId: string | null;
}

export interface LessonResourceItem {
  id: string;
  title: string;
  description: string | null;
  /** null when the library resource was withdrawn: shown as unavailable, never broken (Files spec §7). */
  file: FileMeta | null;
}

export interface CompanyLessonView {
  state: LearningState;
  course: { id: string; title: string };
  lesson: { id: string; title: string; body: string; minutes: number | null; position: number; total: number };
  video: { resourceId: string; title: string; size: number } | null;
  /** The lesson has a video that is no longer available. */
  videoUnavailable: boolean;
  resources: LessonResourceItem[];
  done: { at: string; by: string } | null;
  canComplete: boolean;
  prev: { id: string; title: string } | null;
  next: { id: string; title: string } | null;
}

export interface CompanyResourceItem {
  id: string;
  title: string;
  description: string | null;
  category: string;
  file: FileMeta;
  courses: { id: string; title: string }[];
}

export interface CompanyResourcesView {
  state: LearningState;
  resources: CompanyResourceItem[];
  categories: string[];
}

export function courseStatus(lessons: number, done: number): CourseProgressStatus {
  if (lessons > 0 && done >= lessons) return 'completed';
  return done > 0 ? 'in_progress' : 'not_started';
}

export function percent(done: number, total: number): number {
  return total > 0 ? Math.round((Math.min(done, total) / total) * 100) : 0;
}
