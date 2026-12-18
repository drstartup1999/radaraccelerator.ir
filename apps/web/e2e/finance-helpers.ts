import { expect, type Page } from '@playwright/test';
import { ORIGIN } from './company-helpers';

/** Shared setup for the finance specs (7.1a, 7.1b). */
export const COURSES = [
  { title: '[آزمایشی] مذاکره با خریدار خارجی', status: 'published' },
  { title: '[آزمایشی] بازاریابی دیجیتال بین‌المللی', status: 'published' },
  { title: '[آزمایشی] اسناد و تشریفات گمرکی', status: 'draft' },
];

/** Courses to price (created once through the admin learning API). */
export async function courses(admin: Page): Promise<Record<string, string>> {
  const view = await (await admin.request.get('/api/admin/finance/pricing', { headers: ORIGIN })).json();
  const out: Record<string, string> = {};
  for (const c of view.courses as { courseId: string; courseTitle: string }[]) out[c.courseTitle] = c.courseId;
  for (const c of COURSES) {
    if (out[c.title]) continue;
    const res = await admin.request.post('/api/admin/learning/courses', { data: { title: c.title, summary: '[آزمایشی] خلاصه‌ی دوره.', objectives: [], status: c.status, programIds: [], version: null }, headers: ORIGIN });
    expect(res.status()).toBe(201);
    out[c.title] = (await res.json()).id;
  }
  return out;
}

