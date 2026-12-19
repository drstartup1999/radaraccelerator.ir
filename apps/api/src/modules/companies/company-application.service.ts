import { BadRequestException, ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import {
  COMPANY_DOC_KINDS,
  COMPANY_DOC_MAX_MB,
  DECISION_REASON_LABELS,
  type ConditionSubmitInput,
  answerFileIds,
  applicantForm,
  DEFAULT_UPLOAD_MB,
  applicationProgress,
  companyProfileSchema,
  enrollmentStateLabel,
  keepFormAnswers,
  profileCompletion,
  type Answers,
  type ApplicationDetail,
  type ApplicationPage,
  type ApplicationStatus,
  type FileMeta,
  type CompanyProfile,
  type LifecycleLevel,
  type LifecycleSubStatus,
} from '@radar/contracts';
import type { Prisma } from '@radar/db';
import { PrismaService } from '../../core/prisma.service.js';
import { AccessService } from '../access/access.service.js';
import { AdmissionService } from '../admission/admission.service.js';
import { ApplicationsService, type ApplicationRow } from '../admission/applications.service.js';
import { DecisionsService } from '../admission/decisions.service.js';
import { EvaluationsService } from '../admission/evaluations.service.js';
import { AuditService } from '../audit/audit.service.js';
import { FilesService } from '../files/files.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';
import { ProgramsService } from '../programs/programs.module.js';
import { CompanyWorkspaceService } from './company-workspace.service.js';

type Actor = { id: string; ip: string | null };
type Snapshot = { profile: CompanyProfile; team: ApplicationDetail['team'] };
const CANNOT_APPLY = 'در این مرحله امکان ساختن یا تغییر درخواست ندارید.';

/**
 * Company workspace › Admission application (Company spec §13.2 C, §16 Level 1 → 2; P-33).
 * The admission module owns the application rows; this service decides who may act (from the same
 * capability engine as the navigation) and moves the company's enrollment to applicant on submission.
 */
@Injectable()
export class CompanyApplicationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly company: CompanyWorkspaceService,
    private readonly applications: ApplicationsService,
    private readonly admission: AdmissionService,
    private readonly programs: ProgramsService,
    private readonly users: UserDirectoryService,
    private readonly audit: AuditService,
    private readonly files: FilesService,
    private readonly evaluations: EvaluationsService,
    private readonly decisions: DecisionsService,
  ) {}

  /** Registered companies whose profile module is fully active may start, edit and submit (P-33). */
  private async who(userId: string) {
    const m = await this.company.membership(userId);
    const [{ ctx }, state] = await Promise.all([this.access.context(userId, 'company'), this.company.profileState(userId)]);
    const position = ctx.lifecycle ?? 'registered';
    return { m, position, canApply: position === 'registered' && state === 'active' };
  }

  private async liveSnapshot(userId: string, m: Awaited<ReturnType<CompanyWorkspaceService['membership']>>): Promise<Snapshot> {
    const team = await this.company.team(userId);
    return {
      profile: this.company.profileOf(m.company),
      team: team.members.map((t) => ({ fullName: t.fullName, title: t.title, role: t.role })),
    };
  }

  private snapshotOf(raw: unknown): Snapshot | null {
    if (!raw || typeof raw !== 'object') return null;
    const s = raw as { profile?: unknown; team?: unknown };
    const profile = companyProfileSchema.safeParse(s.profile);
    if (!profile.success) return null;
    const team = Array.isArray(s.team) ? (s.team as Snapshot['team']) : [];
    return { profile: profile.data, team };
  }

  async page(userId: string): Promise<ApplicationPage> {
    const { m, position, canApply } = await this.who(userId);
    const rows = await this.applications.forCompany(m.companyId);
    const current = rows.find((r) => r.status === 'draft') ?? rows.find((r) => r.status === 'submitted') ?? null;
    const live = await this.liveSnapshot(userId, m);

    let openPrograms: ApplicationPage['openPrograms'] = [];
    if (canApply && current?.status !== 'draft') {
      const open = (await this.programs.publicPrograms('current')).filter((p) => p.applicationOpen);
      const [ready, enrollments] = await Promise.all([
        this.applications.formReady(open.map((p) => p.id)),
        this.prisma.client.enrollment.findMany({ where: { companyId: m.companyId, programId: { in: open.map((p) => p.id) } }, select: { programId: true, level: true, subStatus: true } }),
      ]);
      const used = new Set([...rows.map((r) => r.programId), ...enrollments.filter((e) => !(e.level === 'registered' && e.subStatus === 'active')).map((e) => e.programId)]);
      openPrograms = open.map((p) => ({ id: p.id, title: p.title, slug: p.path, applyUntil: p.applyUntil, formReady: ready.has(p.id), applied: used.has(p.id) }));
    }

    const titles = await this.programs.titles(rows.map((r) => r.programId));
    return {
      position,
      canApply,
      current: current ? await this.detail(current, live) : null,
      past: rows
        .filter((r) => r.id !== current?.id)
        .map((r) => ({ id: r.id, programTitle: titles.get(r.programId) ?? '—', status: r.status as ApplicationStatus, submittedAt: r.submittedAt?.toISOString() ?? null })),
      openPrograms,
      completion: profileCompletion(live.profile),
    };
  }

  private async detail(row: ApplicationRow, live: Snapshot): Promise<ApplicationDetail> {
    const submitted = row.status === 'submitted';
    const [window, form, stages, people, enrollment, requests, decision] = await Promise.all([
      this.programs.applicationWindow(row.programId),
      // A draft follows the program's current form; a submitted application keeps the version it was sent with.
      submitted ? this.applications.formVersion(row.formVersionId) : this.applications.programForm(row.programId),
      this.evaluations.companyStages(row),
      this.users.basics([row.updatedById, row.submittedById].filter((x): x is string => !!x)),
      row.enrollmentId ? this.prisma.client.enrollment.findUnique({ where: { id: row.enrollmentId }, include: { history: { orderBy: { at: 'desc' }, take: 12 } } }) : null,
      submitted ? this.programs.titles([row.programId]).then((t) => this.evaluations.requests({ applicationId: row.id }, t)) : [],
      submitted ? this.decisions.decisionOf(row.id) : null,
    ]);
    const snap = submitted ? (this.snapshotOf(row.profileSnapshot) ?? live) : live;
    const person = (id: string | null) => (id && people.get(id) ? { id, fullName: people.get(id)!.fullName } : null);

    const history: ApplicationDetail['history'] = [{ at: row.createdAt.toISOString(), label: 'پیش‌نویس درخواست ساخته شد' }];
    if (row.submittedAt) history.push({ at: row.submittedAt.toISOString(), label: 'درخواست ارسال شد و شرکت متقاضی شد' });
    for (const h of enrollment?.history ?? []) {
      // The applicant transition is the submission itself; later steps (admission results) are listed as they come.
      if (!row.submittedAt || h.reason === 'application.submitted' || h.at.getTime() < row.submittedAt.getTime()) continue;
      const [level, sub] = h.toState.split(':') as [LifecycleLevel, LifecycleSubStatus];
      history.push({ at: h.at.toISOString(), label: (h.reason && DECISION_REASON_LABELS[h.reason]) || enrollmentStateLabel(level, sub ?? 'active') });
    }
    history.sort((a, b) => b.at.localeCompare(a.at));

    const definition = form ? applicantForm(form.definition) : null;
    const answers = (row.answers ?? {}) as Answers;
    const files = definition ? await this.files.owned({ type: 'company', id: row.companyId }, answerFileIds(definition, answers)) : new Map<string, FileMeta>();
    return {
      id: row.id,
      status: row.status as ApplicationStatus,
      program: window
        ? { id: window.id, title: window.title, slug: window.path, applyUntil: window.applyUntil, applicationOpen: window.applicationOpen }
        : { id: row.programId, title: '—', slug: row.programId, applyUntil: null, applicationOpen: false },
      form: form && definition ? { name: form.name, version: form.number, definition } : null,
      answers,
      files: Object.fromEntries(files),
      profile: snap.profile,
      team: snap.team,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      updatedBy: person(row.updatedById),
      submittedAt: row.submittedAt?.toISOString() ?? null,
      submittedBy: person(row.submittedById),
      stages,
      history,
      requests,
      decision: decision ? await this.decisions.companyView(decision, window?.title ?? '—') : null,
    };
  }

  /** Any member answers an open follow-up request from the program's staff (§3.3 B.3); the answer is then read-only. */
  async replyRequest(actor: Actor, requestId: string, body: string): Promise<ApplicationPage> {
    const { m } = await this.who(actor.id);
    await this.evaluations.replyRequest(actor, m.companyId, requestId, body);
    return this.page(actor.id);
  }

  /** Starts a draft for an open program that has a published form. */
  async start(actor: Actor, programId: string): Promise<ApplicationPage> {
    const { m, canApply } = await this.who(actor.id);
    if (!canApply) throw new ForbiddenException(CANNOT_APPLY);
    const rows = await this.applications.forCompany(m.companyId);
    if (rows.some((r) => r.status === 'draft')) throw new ConflictException({ message: 'یک پیش‌نویس درخواست دارید؛ اول آن را ارسال یا حذف کنید.', code: 'draft_exists' });
    const [window, form, enrollment] = await Promise.all([
      this.programs.applicationWindow(programId),
      this.applications.programForm(programId),
      this.prisma.client.enrollment.findUnique({ where: { companyId_programId: { companyId: m.companyId, programId } } }),
    ]);
    if (!window?.applicationOpen) throw new BadRequestException({ message: 'این برنامه الان درخواست نمی‌پذیرد.', fields: { programId: 'برنامه در حال ثبت‌نام نیست.' } });
    if (!form) throw new BadRequestException({ message: 'فرم درخواست این برنامه هنوز منتشر نشده است.', fields: { programId: 'فرم درخواست آماده نیست.' } });
    if (enrollment && !(enrollment.level === 'registered' && enrollment.subStatus === 'active')) throw new ConflictException({ message: 'برای این برنامه پیش‌تر درخواست داده‌اید.', code: 'applied' });
    const row = await this.applications.create({ companyId: m.companyId, programId, formVersionId: form.id, actorId: actor.id });
    await this.audit.record({ actorId: actor.id, action: 'application.started', entityType: 'company', entityId: m.companyId, ip: actor.ip, data: { applicationId: row.id, programId, formVersionId: form.id } });
    return this.page(actor.id);
  }

  private async draft(actorId: string, id: string) {
    const who = await this.who(actorId);
    if (!who.canApply) throw new ForbiddenException(CANNOT_APPLY);
    const row = await this.applications.byId(who.m.companyId, id);
    if (row.status !== 'draft') throw new ConflictException({ message: 'این درخواست ارسال شده است و دیگر تغییر نمی‌کند.', code: 'submitted' });
    return { ...who, row };
  }

  /** Autosave. Answers outside the applicant form are dropped; required answers are checked only on submission. */
  async save(actor: Actor, id: string, input: { answers: Answers; expectedUpdatedAt: string }): Promise<ApplicationDetail> {
    const { m, row } = await this.draft(actor.id, id);
    const [window, form] = await Promise.all([this.programs.applicationWindow(row.programId), this.applications.programForm(row.programId)]);
    if (!window?.applicationOpen) throw new ConflictException({ message: 'مهلت ثبت درخواست این برنامه تمام شده است.', code: 'closed' });
    if (!form) throw new ConflictException({ message: 'فرم درخواست این برنامه در دسترس نیست.', code: 'no_form' });
    const definition = applicantForm(form.definition);
    const saved = await this.applications.saveDraft(row, {
      answers: await this.ownFiles(m.companyId, definition, keepFormAnswers(definition, input.answers)),
      formVersionId: form.id,
      expectedUpdatedAt: input.expectedUpdatedAt,
      actorId: actor.id,
    });
    return this.detail(saved, await this.liveSnapshot(actor.id, m));
  }

  /** File answers keep only files this company uploaded for applications; anything else is dropped. */
  private async ownFiles(companyId: string, definition: ReturnType<typeof applicantForm>, answers: Answers): Promise<Answers> {
    const ids = answerFileIds(definition, answers);
    if (!ids.length) return answers;
    const known = await this.files.owned({ type: 'company', id: companyId }, ids, 'application');
    const out: Answers = { ...answers };
    for (const f of definition.sections.flatMap((sec) => sec.fields)) {
      if (f.type === 'file' && Array.isArray(out[f.id])) out[f.id] = (out[f.id] as string[]).filter((x) => known.has(x));
    }
    return out;
  }

  /** Uploads a file for one file question of a draft; the client then adds its id to the answers (P-35). */
  async upload(actor: Actor, id: string, input: { field: string; name: string; body: Buffer }): Promise<FileMeta> {
    const { m, row } = await this.draft(actor.id, id);
    const form = await this.applications.programForm(row.programId);
    const field = form ? applicantForm(form.definition).sections.flatMap((sec) => sec.fields).find((f) => f.id === input.field) : null;
    if (!field || field.type !== 'file' || !field.fileKinds?.length) throw new BadRequestException({ message: 'این پرسش فایل نمی‌پذیرد.', code: 'field' });
    return this.files.store({
      owner: { type: 'company', id: m.companyId },
      purpose: 'application',
      name: input.name,
      body: input.body,
      kinds: field.fileKinds,
      maxMb: field.maxSizeMb ?? DEFAULT_UPLOAD_MB,
      actorId: actor.id,
    });
  }

  /** A file of the signed-in member's own company, for download. */
  async download(userId: string, fileId: string) {
    const m = await this.company.membership(userId);
    return this.files.open({ type: 'company', id: m.companyId }, fileId);
  }

  /** Final submission: freezes answers and a profile snapshot and moves the enrollment to applicant (§16). */
  async submit(actor: Actor, id: string, input: { expectedUpdatedAt: string }): Promise<ApplicationPage> {
    const { m, row } = await this.draft(actor.id, id);
    const [window, form, enrollment] = await Promise.all([
      this.programs.applicationWindow(row.programId),
      this.applications.programForm(row.programId),
      this.prisma.client.enrollment.findUnique({ where: { companyId_programId: { companyId: m.companyId, programId: row.programId } } }),
    ]);
    if (!window?.applicationOpen) throw new ConflictException({ message: 'مهلت ثبت درخواست این برنامه تمام شده است.', code: 'closed' });
    if (!form) throw new ConflictException({ message: 'فرم درخواست این برنامه در دسترس نیست.', code: 'no_form' });
    if (enrollment && !(enrollment.level === 'registered' && enrollment.subStatus === 'active')) throw new ConflictException({ message: 'برای این برنامه پیش‌تر درخواست داده‌اید.', code: 'applied' });

    const snapshot = await this.liveSnapshot(actor.id, m);
    if (profileCompletion(snapshot.profile).percent < 100) throw new BadRequestException({ message: 'پیش از ارسال، پروفایل شرکت را کامل کنید.', code: 'profile' });
    const definition = applicantForm(form.definition);
    const answers = await this.ownFiles(m.companyId, definition, keepFormAnswers(definition, row.answers as Answers));
    const progress = applicationProgress(definition, answers);
    if (!progress.complete) throw new BadRequestException({ message: 'به همه‌ی پرسش‌های لازم پاسخ دهید.', fields: progress.errors });

    const at = new Date();
    await this.prisma.client.$transaction(async (tx) => {
      const from = enrollment ? `${enrollment.level}:${enrollment.subStatus}` : null;
      const e = enrollment
        ? await tx.enrollment.update({ where: { id: enrollment.id }, data: { level: 'applicant', subStatus: 'active' } })
        : await tx.enrollment.create({ data: { companyId: m.companyId, programId: row.programId, level: 'applicant' } });
      await tx.lifecycleHistory.create({ data: { enrollmentId: e.id, fromState: from, toState: 'applicant:active', actorId: actor.id, reason: 'application.submitted', at } });
      await this.applications.markSubmitted(tx, {
        id: row.id,
        expectedUpdatedAt: input.expectedUpdatedAt,
        answers,
        formVersionId: form.id,
        profileSnapshot: snapshot as unknown as Prisma.InputJsonValue,
        enrollmentId: e.id,
        actorId: actor.id,
        at,
      });
      // Submitted documents become part of the application and can no longer be deleted.
      await this.files.link(tx, { type: 'company', id: m.companyId }, answerFileIds(definition, answers), { type: 'application', id: row.id });
    });
    await this.audit.record({ actorId: actor.id, action: 'application.submitted', entityType: 'company', entityId: m.companyId, ip: actor.ip, data: { applicationId: row.id, programId: row.programId, formVersionId: form.id } });
    const submitted = await this.prisma.client.application.findUnique({ where: { id: row.id } });
    if (submitted) await this.evaluations.requestCurrentStage(actor.id, submitted);
    return this.page(actor.id);
  }

  async discard(actor: Actor, id: string, input: { expectedUpdatedAt: string }): Promise<ApplicationPage> {
    const { m, row } = await this.draft(actor.id, id);
    await this.applications.discard(row, input.expectedUpdatedAt);
    await this.audit.record({ actorId: actor.id, action: 'application.discarded', entityType: 'company', entityId: m.companyId, ip: actor.ip, data: { applicationId: row.id, programId: row.programId } });
    return this.page(actor.id);
  }

  // ── conditions of a conditional admission (Company spec §13.2 D) ────────────

  /** Members of a company with a conditional admission attach a file to a condition (PDF, image, Office). */
  async uploadConditionFile(actor: Actor, conditionId: string, input: { name: string; body: Buffer }): Promise<FileMeta> {
    const m = await this.company.membership(actor.id);
    return this.decisions.storeConditionFile(m.companyId, conditionId, { ...input, actorId: actor.id, kinds: COMPANY_DOC_KINDS, maxMb: COMPANY_DOC_MAX_MB });
  }

  async submitCondition(actor: Actor, conditionId: string, input: ConditionSubmitInput): Promise<ApplicationPage> {
    const m = await this.company.membership(actor.id);
    const { applicationId } = await this.decisions.submitCondition(m.companyId, conditionId, { ...input, actorId: actor.id });
    await this.audit.record({ actorId: actor.id, action: 'admission.condition_submitted', entityType: 'application', entityId: applicationId, ip: actor.ip, data: { conditionId, files: input.fileIds.length } });
    return this.page(actor.id);
  }
}
