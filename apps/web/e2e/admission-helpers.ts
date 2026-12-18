import { expect, type Browser, type Page } from '@playwright/test';
import { ACCOUNTS, signIn } from './helpers';
import { ORIGIN } from './company-helpers';

/** Shared admission helpers: move an applicant through every stage and the council by API (5.5, 6.1). */
export const PROGRAM = '00000000-0000-4000-8000-000000000002';
export const SECOND_MEMBER = '09000000015';

export async function staff(browser: Browser, mobile: string): Promise<Page> {
  const page = await browser.newPage();
  await signIn(page, mobile);
  return page;
}

export async function apiEvaluate(page: Page, start: string, base: string, stage: string, answers: Record<string, number>, comment: string) {
  const { id } = await (await page.request.post(start, { data: { stage }, headers: ORIGIN })).json();
  const ev = await (await page.request.get(`${base}/${id}`, { headers: ORIGIN })).json();
  const saved = await (await page.request.put(`${base}/${id}`, { data: { answers, comment, expectedUpdatedAt: ev.updatedAt }, headers: ORIGIN })).json();
  expect((await page.request.post(`${base}/${id}/submit`, { data: { expectedUpdatedAt: saved.updatedAt }, headers: ORIGIN })).status()).toBe(201);
}

export type Roles = { coach: Page; evaluator: Page; mentor: Page; council: Page; second: Page };
export type Ids = { applicationId: string; companyId: string };

export async function find(coach: Page, name: string): Promise<Ids> {
  const list = await (await coach.request.get(`/api/coach/admission?filter=all&q=${encodeURIComponent(name)}`, { headers: ORIGIN })).json();
  const row = list.rows[0] as { applicationId: string; company: { id: string } };
  return { applicationId: row.applicationId, companyId: row.company.id };
}

export const coachStage = (r: Roles, a: string, stage: string, answers: Record<string, number>, comment: string) =>
  apiEvaluate(r.coach, `/api/coach/admission/applications/${a}/evaluations`, '/api/coach/admission/evaluations', stage, answers, comment);
export const councilEval = (p: Page, a: string, answers: Record<string, number>, comment: string) =>
  apiEvaluate(p, `/api/council/admission/applications/${a}/evaluation`, '/api/council/admission/evaluations', 'council', answers, comment);

/** Every stage before the council, with passing scores. */
export async function toCouncil(r: Roles, ids: Ids) {
  const a = ids.applicationId;
  await coachStage(r, a, 'cv_review', { cvexp: 4, cvexport: 5, cvdocs: 4 }, '[آزمایشی] تیم و مدارک کامل است.');
  await coachStage(r, a, 'initial_interview', { ivteam: 5, ivplan: 4 }, '[آزمایشی] برنامه‌ی ورود به بازار عراق روشن است.');
  await apiEvaluate(r.evaluator, `/api/mentor/evaluations/applications/${a}`, '/api/mentor/evaluations', 'language', { lgspeak: 4, lgwrite: 4 }, '[آزمایشی] مکالمه و مکاتبه‌ی تجاری خوب است.');
  await apiEvaluate(r.mentor, `/api/mentor/evaluations/applications/${a}`, '/api/mentor/evaluations', 'business_knowledge', { bkmarket: 4, bkmodel: 3, bkrules: 4 }, '[آزمایشی] قیمت‌گذاری صادراتی را باید دقیق‌تر کنند.');
}

export const CONDITIONAL = [
  { ccteam: 5, ccproduct: 4, ccmarket: 4, ccfit: 3 },
  { ccteam: 4, ccproduct: 3, ccmarket: 3, ccfit: 3 },
];
export const ACCEPTED = [
  { ccteam: 5, ccproduct: 5, ccmarket: 4, ccfit: 4 },
  { ccteam: 4, ccproduct: 5, ccmarket: 4, ccfit: 5 },
];

export async function decided(r: Roles, ids: Ids, scores: Record<string, number>[]) {
  await toCouncil(r, ids);
  await councilEval(r.council, ids.applicationId, scores[0]!, '[آزمایشی] تیم قوی است؛ گواهی استاندارد بسته‌بندی را پیش از شروع بگیرند.');
  await councilEval(r.second, ids.applicationId, scores[1]!, '[آزمایشی] بازار هدف هنوز روشن است؛ با شرط بپذیریم.');
}

export async function roles(browser: Browser): Promise<Roles> {
  return {
    coach: await staff(browser, ACCOUNTS.coach),
    evaluator: await staff(browser, ACCOUNTS.evaluator),
    mentor: await staff(browser, ACCOUNTS.mentor),
    council: await staff(browser, ACCOUNTS.council),
    second: await staff(browser, SECOND_MEMBER),
  };
}


/** Through every stage and the council, then announced as accepted: the company is a participant (6.1). */
export async function acceptedByAdmin(r: Roles, admin: Page, ids: Ids) {
  await decided(r, ids, ACCEPTED);
  const res = await admin.request.post(`/api/admin/programs/${PROGRAM}/applicants/${ids.applicationId}/announce`, { data: { message: '[آزمایشی] خوشحالیم که برنامه را با شما شروع می‌کنیم. زمان جلسه‌ی آشنایی را کوچ برنامه اعلام می‌کند.', conditions: [] }, headers: ORIGIN });
  expect(res.status()).toBe(200);
}
