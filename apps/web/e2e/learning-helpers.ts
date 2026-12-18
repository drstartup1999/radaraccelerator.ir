import { expect, type Page } from '@playwright/test';
import { ORIGIN } from './company-helpers';

/** Shared learning-center helpers for the 6.2 specs (admin API calls, test data cleanup). */
export type Lib = { resources: { id: string; title: string; file: { kind: string } }[] };
export type Course = { id: string; version: number; lessons: { id: string }[] };

export async function upload(admin: Page, body: Buffer, name: string, title: string, category: string): Promise<string> {
  const qs = new URLSearchParams({ name, title, category });
  const res = await admin.request.post(`/api/admin/learning/library?${qs}`, { data: body, headers: { ...ORIGIN, 'content-type': 'application/octet-stream' } });
  expect(res.status(), await res.text()).toBe(201);
  return ((await res.json()) as Lib).resources.find((r) => r.title === title)!.id;
}

export async function course(admin: Page, info: object, lessons: object[]): Promise<Course> {
  let res = await admin.request.post('/api/admin/learning/courses', { data: { ...info, version: null }, headers: ORIGIN });
  expect(res.status(), await res.text()).toBe(201);
  const c = (await res.json()) as Course;
  res = await admin.request.put(`/api/admin/learning/courses/${c.id}/lessons`, { data: { lessons, version: c.version }, headers: ORIGIN });
  expect(res.status(), await res.text()).toBe(200);
  return (await res.json()) as Course;
}

/** Archives test courses left by earlier runs, so each run shows one set. */
export async function archiveTestCourses(admin: Page) {
  const list = (await (await admin.request.get('/api/admin/learning/courses', { headers: ORIGIN })).json()) as { courses: { id: string; title: string; status: string }[] };
  for (const c of list.courses.filter((x) => x.title.startsWith('[آزمایشی]') && x.status !== 'archived')) {
    const v = await (await admin.request.get(`/api/admin/learning/courses/${c.id}`, { headers: ORIGIN })).json();
    const res = await admin.request.put(`/api/admin/learning/courses/${c.id}`, { data: { title: v.title, summary: v.summary, objectives: v.objectives, status: 'archived', programIds: v.programIds, version: v.version }, headers: ORIGIN });
    expect(res.status(), await res.text()).toBe(200);
  }
  const lib = (await (await admin.request.get('/api/admin/learning/library', { headers: ORIGIN })).json()) as Lib;
  for (const r of lib.resources.filter((x) => x.title.startsWith('[آزمایشی]'))) {
    expect((await admin.request.post(`/api/admin/learning/library/${r.id}/archive`, { headers: ORIGIN })).status()).toBe(200);
  }
}

