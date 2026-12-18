import { tehranYmd, zonedInstant } from '@radar/contracts';
import { expect, type Page } from '@playwright/test';
import { ORIGIN, submittedCompany } from './company-helpers';
import { acceptedByAdmin, find, PROGRAM, roles } from './admission-helpers';

/** Shared calendar test data (6.3): events around this week, all marked [آزمایشی]. */

export type Options = { types?: never; programs: { id: string }[]; people: { id: string; role: string; companyId: string | null; programIds: string[] }[] };
export type Type = { id: string; key: string | null };
export type Detail = { id: string; version: number };

export const day = (offset: number) => tehranYmd(new Date(Date.now() + offset * 86_400_000));
export const at = (d: string, hm: string) => zonedInstant(d, hm, 'Asia/Tehran').toISOString();

export async function post(p: Page, url: string, data: object, status = 201): Promise<Detail> {
  const res = await p.request.post(url, { data, headers: ORIGIN });
  expect(res.status(), await res.text()).toBe(status);
  return (await res.json()) as Detail;
}

/** Test events around this week, all marked [آزمایشی]. */
export async function seedCalendar(admin: Page, coach: Page, companyId: string, others: string[]) {
  // Earlier runs' test events are cancelled so they neither clash nor crowd this run.
  const old = (await (await admin.request.get(`/api/admin/calendar?from=${day(-20)}&to=${day(40)}&status=scheduled&tasks=0`, { headers: ORIGIN })).json()) as { events: { id: string; title: string }[] };
  for (const e of old.events.filter((x) => x.title.startsWith('[آزمایشی]'))) {
    const d = (await (await admin.request.get(`/api/admin/calendar/events/${e.id}`, { headers: ORIGIN })).json()) as Detail;
    await post(admin, `/api/admin/calendar/events/${e.id}/cancel`, { reason: '[آزمایشی] پاک‌سازی اجرای قبلی', version: d.version }, 200);
  }
  const types = (await (await admin.request.get('/api/admin/calendar/types', { headers: ORIGIN })).json()) as Type[];
  const type = (key: string) => types.find((t) => t.key === key)!.id;
  const opts = (await (await coach.request.get('/api/coach/calendar/options', { headers: ORIGIN })).json()) as Options;
  const mentor = opts.people.find((p) => p.role.includes('منتور') && p.programIds.includes(PROGRAM))!.id;
  const coachId = opts.people.find((p) => p.role.includes('کوچ') && p.programIds.includes(PROGRAM))!.id;
  const member = opts.people.find((p) => p.companyId === companyId)!.id;
  const base = { programId: PROGRAM, companyId, responsibleId: coachId, location: '[آزمایشی] اتاق بازرگانی اصفهان، سالن ۲' };

  const coaching = await post(coach, '/api/coach/calendar/events', { ...base, title: '[آزمایشی] جلسه‌ی کوچینگ ماهانه', typeId: type('coaching'), startsAt: at(day(1), '10:00'), endsAt: at(day(1), '11:00'), participantIds: [mentor, member], description: '[آزمایشی] مرور نقشه‌ی راه و وظایف ماه آینده.' });
  await post(coach, '/api/coach/calendar/events', { ...base, title: '[آزمایشی] جلسه‌ی منتورینگ بازار امارات', typeId: type('mentoring'), startsAt: at(day(1), '10:30'), endsAt: at(day(1), '12:00'), participantIds: [mentor], meetingUrl: 'https://meet.example.com/radar-test', acknowledgeConflicts: true });
  await post(admin, '/api/admin/calendar/events', { programId: PROGRAM, companyId: null, companyIds: [companyId, ...others], title: '[آزمایشی] کلاس قیمت‌گذاری صادراتی', typeId: type('class'), startsAt: at(day(2), '14:00'), endsAt: at(day(2), '16:00'), responsibleId: coachId, location: '[آزمایشی] سالن آموزش' });
  await post(admin, '/api/admin/calendar/events', { programId: PROGRAM, companyId, title: '[آزمایشی] مصاحبه‌ی شورای راهبردی', typeId: type('council_interview'), startsAt: at(day(3), '09:00'), endsAt: at(day(3), '10:30'), participantIds: [coachId] });
  const platform = await post(admin, '/api/admin/calendar/events', { title: '[آزمایشی] نشست عمومی شرکت‌های پلتفرم', typeId: type('other'), startsAt: at(day(5), '16:00'), endsAt: at(day(5), '17:00'), meetingUrl: 'https://meet.example.com/radar-all' });
  await post(admin, '/api/admin/calendar/events', { programId: PROGRAM, companyIds: others, title: '[آزمایشی] کارگاه دوروزه‌ی بازاریابی دیجیتال', typeId: type('class'), startsAt: at(day(8), '09:00'), endsAt: at(day(9), '13:00') });
  const follow = await post(coach, '/api/coach/calendar/events', { ...base, title: '[آزمایشی] جلسه‌ی پیگیری اسناد', typeId: type('coaching'), startsAt: at(day(-2), '15:00'), endsAt: at(day(-2), '16:00'), participantIds: [member] });
  await post(coach, `/api/coach/calendar/events/${follow.id}/cancel`, { reason: '[آزمایشی] شرکت مدارک را زودتر فرستاد.', version: 1 }, 200);
  const moved = await post(coach, '/api/coach/calendar/events', { ...base, title: '[آزمایشی] ارزیابی تخصصی محصول', typeId: type('specialized_evaluation'), startsAt: at(day(4), '11:00'), endsAt: at(day(4), '12:00'), participantIds: [mentor] });
  const res = await coach.request.put(`/api/coach/calendar/events/${moved.id}`, { data: { ...base, title: '[آزمایشی] ارزیابی تخصصی محصول', typeId: type('specialized_evaluation'), startsAt: at(day(4), '13:00'), endsAt: at(day(4), '14:30'), participantIds: [mentor], reason: '[آزمایشی] درخواست منتور', version: 1 }, headers: ORIGIN });
  expect(res.status(), await res.text()).toBe(200);
  expect((await coach.request.post(`/api/coach/monitoring/${companyId}/tasks`, { data: { title: '[آزمایشی] تحلیل بازار هدف', description: '[آزمایشی] گزارش کوتاه.', dueOn: day(3) }, headers: ORIGIN })).status()).toBe(201);
  return { coaching, platform: platform.id };
}

export async function accepted(browser: Parameters<typeof submittedCompany>[0], r: Awaited<ReturnType<typeof roles>>, admin: Page, name: string) {
  const company = (await submittedCompany(browser, name, true))!;
  const ids = await find(r.coach, name);
  await acceptedByAdmin(r, admin, ids);
  return { company, ids };
}

