import { MENTOR_ROLE_LABELS, type MentorProgramRef } from '@radar/contracts';

export const MENTOR_BASE = '/mentor';
export const MENTOR_EVALUATIONS = `${MENTOR_BASE}/evaluations`;
export const mentorEvaluationHref = (id: string) => `${MENTOR_EVALUATIONS}/${id}`;
export const mentorFileBase = (applicationId: string) => `/api/mentor/evaluations/applications/${applicationId}/files`;

/** «منتور و ارزیاب» */
export function rolesText(roles: MentorProgramRef['roles']): string {
  return roles.map((r) => MENTOR_ROLE_LABELS[r]).join(' و ');
}

/** «منتور «برنامه‌ی الف»» or a hint when the user is on no program's staff yet. */
export function programLine(programs: MentorProgramRef[]): string {
  if (!programs.length) return 'هنوز در کادر برنامه‌ای نیستید؛ مدیر برنامه شما را اضافه می‌کند.';
  const shown = programs.slice(0, 2).map((p) => `${rolesText(p.roles)} «${p.title}»`).join('، ');
  return programs.length > 2 ? `${shown} و ${(programs.length - 2).toLocaleString('fa-IR')} برنامه‌ی دیگر` : shown;
}
