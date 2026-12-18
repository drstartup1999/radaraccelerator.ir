import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  allFields,
  answerFileIds,
  applicantForm,
  countReports,
  DEFAULT_UPLOAD_MB,
  keepFormAnswers,
  reportKey,
  reportOverdue,
  reportPeriods,
  reportRemindersSchema,
  reportScheduleSchema,
  sortReports,
  tehranYmd,
  validateAnswers,
  type Answers,
  type FileMeta,
  type FormDefinition,
  type PersonRef,
  type ReportActivityView,
  type ReportCounts,
  type ReportReminders,
  type ReportRow,
  type ReportSchedule,
  type ReportStatus,
  type ReportSubmissionView,
  type ReportSubmitter,
  type ReportVerdict,
  type ReportView,
  type StageFormChoice,
  type TaskAwaitingReview,
  type UpcomingReport,
  DEFAULT_REPORT_REMINDERS,
} from '@radar/contracts';
import { Prisma } from '@radar/db';
import { PrismaService } from '../../core/prisma.service.js';
import { FilesService } from '../files/files.service.js';
import { FormsService } from '../forms/forms.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';

/** The enrollment a report belongs to, resolved and access-checked by the calling workspace. */
export interface ReportOwner {
  enrollmentId: string;
  companyId: string;
  programId: string;
  /** Tehran day the company became a participant: earlier periods are not owed. */
  since: string;
}

export const REPORT_FILE_PURPOSE = 'report_file';

const STALE = 'این گزارش در این فاصله تغییر کرده است. صفحه را دوباره باز کنید.';
const ymd = (d: Date) => d.toISOString().slice(0, 10);
const day = (s: string) => new Date(`${s}T00:00:00Z`);

type ActivityDb = Prisma.ReportActivityGetPayload<object>;
type ReportDb = Prisma.CompanyReportGetPayload<{ include: { submissions: true } }>;

const schedule = (a: ActivityDb): ReportSchedule => {
  const r = reportScheduleSchema.safeParse(a.schedule);
  return r.success ? r.data : { kind: 'once', dueOn: ymd(a.createdAt) };
};
const reminders = (a: ActivityDb): ReportReminders => {
  const r = reportRemindersSchema.safeParse(a.reminders);
  return r.success ? r.data : DEFAULT_REPORT_REMINDERS;
};
const answersOf = (v: Prisma.JsonValue): Answers => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Answers) : {});

/** Periods of an activity a company sees: owed from `since`, open once the previous period's due day has passed. */
function visiblePeriods(periods: string[], since: string, today: string) {
  const open: { dueOn: string; period: number }[] = [];
  let upcoming: string | null = null;
  periods.forEach((d, i) => {
    if (d < since) return;
    const opened = i === 0 || periods[i - 1]! < today;
    if (opened) open.push({ dueOn: d, period: i + 1 });
    else if (!upcoming) upcoming = d;
  });
  return { open, upcoming: upcoming as string | null };
}

/**
 * Acceleration › periodic company reports (6.1c, P-44). Public service: the program's reporting activities, each
 * company's report per period, its frozen submissions and the coach's reviews. Callers decide who may act on which
 * enrollment; this service keeps the rules of the report itself and never reads another module's tables.
 */
@Injectable()
export class ReportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UserDirectoryService,
    private readonly files: FilesService,
    private readonly forms: FormsService,
  ) {}

  // ─── Admin: reporting activities ───────────────────────────────────────────

  async activities(programId: string): Promise<{ activities: ReportActivityView[]; version: string; forms: StageFormChoice[] }> {
    const [rows, all, choices] = await Promise.all([
      this.prisma.client.reportActivity.findMany({ where: { programId, archivedAt: null }, orderBy: { position: 'asc' } }),
      this.prisma.client.reportActivity.findMany({ where: { programId }, select: { updatedAt: true } }),
      this.forms.choices(),
    ]);
    const version = all.reduce((m, r) => (r.updatedAt.toISOString() > m ? r.updatedAt.toISOString() : m), '');
    const [refs, used] = await Promise.all([
      this.forms.refs(rows.map((r) => r.formVersionId)),
      this.prisma.client.companyReport.groupBy({ by: ['activityId'], where: { activityId: { in: rows.map((r) => r.id) } }, _count: true }),
    ]);
    const usage = new Map(used.map((u) => [u.activityId, u._count]));
    return {
      version,
      forms: choices.filter((c) => c.purpose === 'company_report'),
      activities: rows.map((r) => {
        const ref = refs.get(r.formVersionId);
        const s = schedule(r);
        return {
          id: r.id,
          title: r.title,
          description: r.description,
          formVersionId: r.formVersionId,
          form: ref ? { templateId: ref.templateId, name: ref.templateName, number: ref.number, latestNumber: ref.latestNumber, latestVersionId: ref.latestVersionId } : null,
          submitter: r.submitter as ReportSubmitter,
          schedule: s,
          reminders: reminders(r),
          periods: reportPeriods(s).length,
          reports: usage.get(r.id) ?? 0,
        };
      }),
    };
  }

  /** Saves the list. Activities left out are archived, not deleted: reports already started keep them. */
  async saveActivities(
    programId: string,
    input: { id: string | null; title: string; description: string; formVersionId: string; submitter: ReportSubmitter; schedule: ReportSchedule; reminders: ReportReminders }[],
    version: string,
  ) {
    const purposes = await this.forms.purposes(input.map((a) => a.formVersionId));
    const fields: Record<string, string> = {};
    input.forEach((a, i) => {
      if (purposes.get(a.formVersionId) !== 'company_report') fields[`activities.${i}.formVersionId`] = 'یک فرم «گزارش شرکت» منتشرشده انتخاب کنید.';
    });
    if (Object.keys(fields).length) throw new BadRequestException({ message: 'فرم بعضی گزارش‌ها معتبر نیست.', fields });
    await this.prisma.client.$transaction(async (tx) => {
      const rows = await tx.reportActivity.findMany({ where: { programId }, select: { id: true, updatedAt: true, archivedAt: true } });
      const current = rows.reduce((m, r) => (r.updatedAt.toISOString() > m ? r.updatedAt.toISOString() : m), '');
      if (current !== version) throw new ConflictException('گزارش‌های این برنامه در این فاصله تغییر کرده است. صفحه را دوباره باز کنید.');
      const live = new Set(rows.filter((r) => !r.archivedAt).map((r) => r.id));
      const kept = new Set(input.map((a) => a.id).filter((x): x is string => !!x));
      for (const id of kept) if (!live.has(id)) throw new BadRequestException('یکی از گزارش‌ها پیدا نشد. صفحه را دوباره باز کنید.');
      const now = new Date();
      const gone = [...live].filter((id) => !kept.has(id));
      if (gone.length) await tx.reportActivity.updateMany({ where: { id: { in: gone } }, data: { archivedAt: now, updatedAt: now } });
      for (const [i, a] of input.entries()) {
        const data = {
          position: i,
          title: a.title,
          description: a.description,
          formVersionId: a.formVersionId,
          submitter: a.submitter,
          schedule: a.schedule as unknown as Prisma.InputJsonValue,
          reminders: a.reminders as unknown as Prisma.InputJsonValue,
          updatedAt: now,
        };
        if (a.id) await tx.reportActivity.update({ where: { id: a.id }, data });
        else await tx.reportActivity.create({ data: { programId, ...data } });
      }
    });
  }

  // ─── Rows ──────────────────────────────────────────────────────────────────

  private async names(ids: (string | null | undefined)[]): Promise<Map<string, PersonRef>> {
    const basics = await this.users.basics(ids.filter((x): x is string => !!x));
    return new Map([...basics.values()].map((u) => [u.id, { id: u.id, fullName: u.fullName }]));
  }

  private row(a: ActivityDb, dueOn: string, period: number, periods: number, r: Pick<ReportDb, 'id' | 'status' | 'submissions'> | null, today: string): ReportRow {
    const status: ReportStatus = r ? (r.status as ReportStatus) : 'not_started';
    const last = r?.submissions.reduce<Date | null>((m, s) => (!m || s.submittedAt > m ? s.submittedAt : m), null) ?? null;
    return {
      activityId: a.id,
      activityTitle: a.title,
      dueOn,
      period,
      periods,
      reportId: r?.id ?? null,
      status,
      overdue: reportOverdue(status, dueOn, today),
      submissions: r?.submissions.length ?? 0,
      lastSubmittedAt: last?.toISOString() ?? null,
    };
  }

  /** Every report the company sees now, and the next period of each activity. */
  async list(owner: ReportOwner): Promise<{ reports: ReportRow[]; counts: ReportCounts; upcoming: UpcomingReport[]; configured: boolean }> {
    const [reports, live] = await Promise.all([
      this.prisma.client.companyReport.findMany({ where: { enrollmentId: owner.enrollmentId }, include: { submissions: { select: { submittedAt: true } }, activity: true } }),
      this.prisma.client.reportActivity.findMany({ where: { programId: owner.programId, archivedAt: null }, orderBy: { position: 'asc' } }),
    ]);
    const today = tehranYmd(new Date());
    const byKey = new Map(reports.map((r) => [reportKey(r.activityId, ymd(r.dueOn)), r]));
    const rows: ReportRow[] = [];
    const upcoming: UpcomingReport[] = [];
    const seen = new Set<string>();
    for (const a of live) {
      const periods = reportPeriods(schedule(a));
      const v = visiblePeriods(periods, owner.since, today);
      for (const p of v.open) {
        const k = reportKey(a.id, p.dueOn);
        seen.add(k);
        rows.push(this.row(a, p.dueOn, p.period, periods.length, (byKey.get(k) as ReportDb | undefined) ?? null, today));
      }
      if (v.upcoming) upcoming.push({ activityId: a.id, activityTitle: a.title, dueOn: v.upcoming });
    }
    // Reports already started stay listed even if their activity was archived or rescheduled.
    for (const r of reports) {
      const k = reportKey(r.activityId, ymd(r.dueOn));
      if (seen.has(k)) continue;
      const periods = reportPeriods(schedule(r.activity));
      const idx = periods.indexOf(ymd(r.dueOn));
      rows.push(this.row(r.activity, ymd(r.dueOn), idx >= 0 ? idx + 1 : 1, Math.max(periods.length, 1), r as unknown as ReportDb, today));
    }
    const sorted = sortReports(rows);
    return { reports: sorted, counts: countReports(sorted), upcoming: upcoming.sort((x, y) => x.dueOn.localeCompare(y.dueOn)), configured: live.length > 0 };
  }

  /** Reports of several enrollments at a glance (dashboards). */
  async summaries(owners: ReportOwner[]): Promise<Map<string, { counts: ReportCounts; next: { key: string; title: string; dueOn: string } | null }>> {
    const out = new Map<string, { counts: ReportCounts; next: { key: string; title: string; dueOn: string } | null }>();
    for (const o of owners) {
      const l = await this.list(o);
      const owed = l.reports.filter((r) => r.status === 'not_started' || r.status === 'draft' || r.status === 'revision').sort((a, b) => a.dueOn.localeCompare(b.dueOn));
      const n = owed[0];
      out.set(o.enrollmentId, { counts: l.counts, next: n ? { key: reportKey(n.activityId, n.dueOn), title: n.activityTitle, dueOn: n.dueOn } : null });
    }
    return out;
  }

  /** Newest report submissions waiting for review in these programs (company names resolved by the caller). */
  async awaitingReview(programIds: string[], take = 8): Promise<{ items: Omit<TaskAwaitingReview, 'companyName'>[]; total: number }> {
    if (!programIds.length) return { items: [], total: 0 };
    const where = { programId: { in: programIds }, status: 'submitted' };
    const [rows, total] = await Promise.all([
      this.prisma.client.companyReport.findMany({ where, include: { activity: { select: { title: true } }, submissions: { orderBy: { number: 'desc' }, take: 1 } }, orderBy: { updatedAt: 'asc' }, take }),
      this.prisma.client.companyReport.count({ where }),
    ]);
    return {
      total,
      items: rows.map((r) => ({
        kind: 'report' as const,
        id: reportKey(r.activityId, ymd(r.dueOn)),
        title: `گزارش «${r.activity.title}»`,
        companyId: r.companyId,
        submittedAt: (r.submissions[0]?.submittedAt ?? r.updatedAt).toISOString(),
        number: r.submissions[0]?.number ?? 1,
      })),
    };
  }

  async awaitingByEnrollment(enrollmentIds: string[]): Promise<Map<string, number>> {
    if (!enrollmentIds.length) return new Map();
    const g = await this.prisma.client.companyReport.groupBy({ by: ['enrollmentId'], where: { enrollmentId: { in: enrollmentIds }, status: 'submitted' }, _count: true });
    return new Map(g.map((x) => [x.enrollmentId, x._count]));
  }

  // ─── One report ────────────────────────────────────────────────────────────

  /** The activity and period behind a key; the period must be open to this company (or already started). */
  private async locate(owner: ReportOwner, activityId: string, dueOn: string) {
    const a = await this.prisma.client.reportActivity.findFirst({ where: { id: activityId, programId: owner.programId } });
    if (!a) throw new NotFoundException('این گزارش پیدا نشد.');
    const report = await this.prisma.client.companyReport.findUnique({
      where: { activityId_enrollmentId_dueOn: { activityId, enrollmentId: owner.enrollmentId, dueOn: day(dueOn) } },
      include: { submissions: { orderBy: { number: 'desc' } } },
    });
    const periods = reportPeriods(schedule(a));
    const idx = periods.indexOf(dueOn);
    if (!report) {
      if (a.archivedAt || idx < 0) throw new NotFoundException('این گزارش پیدا نشد.');
      const v = visiblePeriods(periods, owner.since, tehranYmd(new Date()));
      if (!v.open.some((p) => p.dueOn === dueOn)) throw new NotFoundException('دوره‌ی این گزارش هنوز باز نشده است.');
    }
    return { a, report, period: idx >= 0 ? idx + 1 : 1, periods: Math.max(periods.length, 1) };
  }

  private async form(versionId: string): Promise<{ name: string; number: number; definition: FormDefinition } | null> {
    const v = await this.forms.version(versionId);
    return v ? { name: v.name, number: v.number, definition: applicantForm(v.definition) } : null;
  }

  async view(owner: ReportOwner, activityId: string, dueOn: string): Promise<ReportView> {
    const { a, report, period, periods } = await this.locate(owner, activityId, dueOn);
    const form = await this.form(report?.formVersionId ?? a.formVersionId);
    const draft = answersOf(report?.answers ?? {});
    const subs = report?.submissions ?? [];
    const fileIds = form ? [...answerFileIds(form.definition, draft), ...subs.flatMap((s) => answerFileIds(form.definition, answersOf(s.answers)))] : [];
    const [names, files] = await Promise.all([
      this.names(subs.flatMap((s) => [s.submittedById, s.reviewedById])),
      this.files.owned({ type: 'company', id: owner.companyId }, fileIds),
    ]);
    const submissionsList: ReportSubmissionView[] = subs.map((s) => ({
      id: s.id,
      number: s.number,
      answers: answersOf(s.answers),
      submittedBy: names.get(s.submittedById) ?? null,
      submittedAt: s.submittedAt.toISOString(),
      review: s.verdict && s.reviewedAt ? { verdict: s.verdict as ReportVerdict, feedback: s.feedback ?? '', by: s.reviewedById ? (names.get(s.reviewedById) ?? null) : null, at: s.reviewedAt.toISOString() } : null,
    }));
    return {
      ...this.row(a, dueOn, period, periods, report, tehranYmd(new Date())),
      description: a.description,
      submitter: a.submitter as ReportSubmitter,
      form,
      answers: draft,
      files: Object.fromEntries(files),
      submissionsList,
      version: report?.updatedAt.toISOString() ?? null,
    };
  }

  async submitterOf(owner: ReportOwner, activityId: string): Promise<ReportSubmitter> {
    const a = await this.prisma.client.reportActivity.findFirst({ where: { id: activityId, programId: owner.programId }, select: { submitter: true } });
    if (!a) throw new NotFoundException('این گزارش پیدا نشد.');
    return a.submitter as ReportSubmitter;
  }

  /** A file of an answer to this report (draft or any submission), for downloads. */
  async openFile(owner: ReportOwner, activityId: string, dueOn: string, fileId: string) {
    const v = await this.view(owner, activityId, dueOn);
    const ids = new Set(v.form ? [...answerFileIds(v.form.definition, v.answers), ...v.submissionsList.flatMap((s) => answerFileIds(v.form!.definition, s.answers))] : []);
    if (!ids.has(fileId)) throw new NotFoundException('فایل پیدا نشد.');
    return this.files.open({ type: 'company', id: owner.companyId }, fileId);
  }

  /** Report titles that files are linked to, for the company's documents page. */
  async titlesOfLinked(links: { type: string; id: string }[]): Promise<Map<string, { key: string; title: string }>> {
    const ids = links.filter((l) => l.type === 'report_submission').map((l) => l.id);
    if (!ids.length) return new Map();
    const rows = await this.prisma.client.reportSubmission.findMany({ where: { id: { in: ids } }, select: { id: true, report: { select: { activityId: true, dueOn: true, activity: { select: { title: true } } } } } });
    return new Map(rows.map((s) => [s.id, { key: reportKey(s.report.activityId, ymd(s.report.dueOn)), title: s.report.activity.title }]));
  }

  // ─── Company ───────────────────────────────────────────────────────────────

  private editable(status: ReportStatus) {
    if (status === 'submitted') throw new ConflictException({ message: 'گزارش ارسال شده و منتظر بررسی کوچ است.', code: 'submitted' });
    if (status === 'accepted') throw new ConflictException({ message: 'این گزارش تأیید نهایی شده است.', code: 'accepted' });
  }

  async storeFile(owner: ReportOwner, activityId: string, dueOn: string, input: { field: string; name: string; body: Buffer; actorId: string }): Promise<FileMeta> {
    const { a, report } = await this.locate(owner, activityId, dueOn);
    this.editable((report?.status as ReportStatus) ?? 'not_started');
    const form = await this.form(report?.formVersionId ?? a.formVersionId);
    const field = form ? allFields(form.definition).find((f) => f.id === input.field) : null;
    if (!field || field.type !== 'file' || !field.fileKinds?.length) throw new BadRequestException({ message: 'این پرسش فایل نمی‌پذیرد.', code: 'field' });
    return this.files.store({ owner: { type: 'company', id: owner.companyId }, purpose: REPORT_FILE_PURPOSE, name: input.name, body: input.body, kinds: field.fileKinds, maxMb: field.maxSizeMb ?? DEFAULT_UPLOAD_MB, actorId: input.actorId });
  }

  /** Keeps only answers to the form's questions, and only files this company uploaded for reports. */
  private async clean(owner: ReportOwner, definition: FormDefinition, answers: Answers): Promise<Answers> {
    const kept = keepFormAnswers(definition, answers);
    const ids = answerFileIds(definition, kept);
    if (!ids.length) return kept;
    const owned = await this.files.owned({ type: 'company', id: owner.companyId }, ids, REPORT_FILE_PURPOSE);
    for (const f of allFields(definition)) if (f.type === 'file' && Array.isArray(kept[f.id])) kept[f.id] = (kept[f.id] as string[]).filter((id) => owned.has(id));
    return kept;
  }

  /** Saves the draft; creates the report on the first save, fixing the form version it is filled in. */
  async save(owner: ReportOwner, activityId: string, dueOn: string, input: { answers: Answers; version: string | null }): Promise<ReportDb> {
    const { a, report } = await this.locate(owner, activityId, dueOn);
    if (report) {
      this.editable(report.status as ReportStatus);
      if (report.updatedAt.toISOString() !== input.version) throw new ConflictException({ message: STALE, code: 'stale' });
    }
    const form = await this.form(report?.formVersionId ?? a.formVersionId);
    if (!form) throw new BadRequestException('فرم این گزارش در دسترس نیست. با مدیر برنامه تماس بگیرید.');
    const answers = (await this.clean(owner, form.definition, input.answers)) as Prisma.InputJsonValue;
    if (!report) {
      try {
        await this.prisma.client.companyReport.create({ data: { activityId, enrollmentId: owner.enrollmentId, companyId: owner.companyId, programId: owner.programId, dueOn: day(dueOn), formVersionId: a.formVersionId, answers } });
      } catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw new ConflictException({ message: STALE, code: 'stale' });
        throw e;
      }
    } else {
      const { count } = await this.prisma.client.companyReport.updateMany({ where: { id: report.id, updatedAt: report.updatedAt }, data: { answers } });
      if (!count) throw new ConflictException({ message: STALE, code: 'stale' });
    }
    return (await this.locate(owner, activityId, dueOn)).report!;
  }

  /** Saves and sends: answers must be complete; the submission is frozen and the coach is next. */
  async submit(actorId: string, owner: ReportOwner, activityId: string, dueOn: string, input: { answers: Answers; version: string | null }): Promise<{ title: string; number: number }> {
    const report = await this.save(owner, activityId, dueOn, input);
    const form = (await this.form(report.formVersionId))!;
    const answers = answersOf(report.answers);
    const errors = validateAnswers(form.definition, answers);
    if (Object.keys(errors).length) throw new BadRequestException({ message: 'چند پرسش پاسخ کامل ندارد؛ کنار هر کدام نوشته شده است. پیش‌نویس ذخیره شد.', fields: errors, code: 'incomplete' });
    const number = (report.submissions[0]?.number ?? 0) + 1;
    const title = await this.prisma.client.$transaction(async (tx) => {
      const { count } = await tx.companyReport.updateMany({ where: { id: report.id, updatedAt: report.updatedAt }, data: { status: 'submitted' } });
      if (!count) throw new ConflictException({ message: STALE, code: 'stale' });
      const s = await tx.reportSubmission.create({ data: { reportId: report.id, number, answers: answers as Prisma.InputJsonValue, submittedById: actorId } });
      await this.files.link(tx, { type: 'company', id: owner.companyId }, answerFileIds(form.definition, answers), { type: 'report_submission', id: s.id });
      const a = await tx.reportActivity.findUniqueOrThrow({ where: { id: activityId }, select: { title: true } });
      return a.title;
    });
    return { title, number };
  }

  // ─── Coach ─────────────────────────────────────────────────────────────────

  async review(actorId: string, owner: ReportOwner, activityId: string, dueOn: string, input: { submissionId: string; verdict: ReportVerdict; feedback: string }): Promise<{ title: string; number: number }> {
    const { a, report } = await this.locate(owner, activityId, dueOn);
    const s = report?.submissions.find((x) => x.id === input.submissionId);
    if (!report || !s) throw new NotFoundException('این ارسال پیدا نشد.');
    if (report.status !== 'submitted' || s.verdict || s.number !== report.submissions[0]?.number) throw new ConflictException({ message: 'این ارسال منتظر بررسی نیست.', code: 'not_submitted' });
    await this.prisma.client.$transaction(async (tx) => {
      const { count } = await tx.reportSubmission.updateMany({ where: { id: s.id, verdict: null }, data: { verdict: input.verdict, feedback: input.feedback || null, reviewedById: actorId, reviewedAt: new Date() } });
      if (!count) throw new ConflictException({ message: 'این ارسال در این فاصله بررسی شده است.', code: 'stale' });
      // Asking for a revision reopens the draft with the sent answers, so the company edits rather than starts over.
      await tx.companyReport.update({ where: { id: report.id }, data: input.verdict === 'accepted' ? { status: 'accepted' } : { status: 'revision', answers: s.answers as Prisma.InputJsonValue } });
    });
    return { title: a.title, number: s.number };
  }
}
