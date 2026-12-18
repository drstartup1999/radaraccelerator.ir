import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import {
  averageAnswers,
  evaluationProblems,
  keepEvaluationAnswers,
  scoreFields,
  weightedScore,
  type Answers,
  type CouncilMemberProgress,
  type CouncilMemberState,
  type FormDefinition,
  type PersonRef,
  type ProjectEvaluationResultView,
  type ProjectEvaluationRow,
  type ProjectEvaluationStatus,
  type ProjectReviewIndividual,
  type ProjectReviewView,
  type StageFormChoice,
  type StageFormRef,
} from '@radar/contracts';
import type { Prisma } from '@radar/db';
import { PrismaService } from '../../core/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { FormsService } from '../forms/forms.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';
import { ProgramsService } from '../programs/programs.module.js';
import { RoadmapService } from './roadmap.service.js';

type Actor = { id: string; ip: string | null };
export type ProjectEvaluationDb = Prisma.ProjectEvaluationGetPayload<{ include: { reviews: true } }>;
type ReviewDb = Prisma.ProjectReviewGetPayload<object>;
/** The enrollment a request belongs to; the companies module resolves it and the caller's right to act on it. */
export interface EvaluationOwner {
  enrollmentId: string;
  companyId: string;
  programId: string;
}

const STALE = { message: 'این ارزیابی در این فاصله تغییر کرده است. صفحه را دوباره باز کنید.', code: 'stale' };
const num = (d: Prisma.Decimal | null | undefined): number | null => (d === null || d === undefined ? null : Number(d));

/**
 * Project and performance evaluation by the Strategic Council (6.5b, P-54; Council spec §3.3). Owns the program's
 * project evaluation form, the coaches' requests, each member's independent review and the computed result.
 * Who may ask (coaches of the program) and who sees which company is decided by the companies module.
 */
@Injectable()
export class ProjectEvaluationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly forms: FormsService,
    private readonly programs: ProgramsService,
    private readonly roadmaps: RoadmapService,
    private readonly users: UserDirectoryService,
    private readonly audit: AuditService,
  ) {}

  // ── program form ──────────────────────────────────────────────────────────

  async formOf(programId: string): Promise<{ ref: StageFormRef | null; versionId: string | null }> {
    const s = await this.prisma.client.projectEvaluationSetting.findUnique({ where: { programId } });
    if (!s?.formVersionId) return { ref: null, versionId: null };
    const refs = await this.forms.refs([s.formVersionId]);
    return { ref: refs.get(s.formVersionId) ?? null, versionId: s.formVersionId };
  }

  async choices(): Promise<StageFormChoice[]> {
    return (await this.forms.choices()).filter((c) => c.purpose === 'project_evaluation');
  }

  /** Requests already made keep the version they were made with; new ones use this one. */
  async setForm(actor: Actor, programId: string, formVersionId: string | null): Promise<void> {
    if (formVersionId) {
      const purposes = await this.forms.purposes([formVersionId]);
      if (purposes.get(formVersionId) !== 'project_evaluation') throw new BadRequestException('فقط فرم‌های منتشرشده با کاربرد «ارزیابی پروژه» را می‌شود انتخاب کرد.');
      const form = await this.forms.version(formVersionId);
      if (!form || !scoreFields(form.definition).length) throw new BadRequestException('فرم ارزیابی پروژه باید دست‌کم یک معیار امتیازدار داشته باشد.');
    }
    const before = await this.prisma.client.projectEvaluationSetting.findUnique({ where: { programId } });
    if ((before?.formVersionId ?? null) === formVersionId) return;
    await this.prisma.client.projectEvaluationSetting.upsert({
      where: { programId },
      create: { programId, formVersionId, updatedById: actor.id },
      update: { formVersionId, updatedById: actor.id },
    });
    await this.audit.record({ actorId: actor.id, action: 'program.project_evaluation_form_set', entityType: 'program', entityId: programId, ip: actor.ip, data: { before: before?.formVersionId ?? null, after: formVersionId } });
  }

  /** Council members of the program now (staff role council). */
  async memberIds(programId: string): Promise<string[]> {
    const p = await this.programs.adminSummary(programId);
    return [...new Set((p?.staff ?? []).filter((s) => s.role === 'council').map((s) => s.userId))];
  }

  private async membersOf(programIds: string[]): Promise<Map<string, string[]>> {
    const staff = await this.programs.staffOf([...new Set(programIds)]);
    const out = new Map<string, string[]>();
    for (const id of new Set(programIds)) out.set(id, [...new Set(staff.filter((s) => s.programId === id && s.role === 'council').map((s) => s.userId))]);
    return out;
  }

  // ── requests ──────────────────────────────────────────────────────────────

  /** Achieved milestones of the company's roadmap that have no open or completed evaluation. */
  async openMilestones(owner: EvaluationOwner): Promise<{ id: string; title: string; phase: string; achievedAt: string }[]> {
    const roadmap = await this.roadmaps.ensure({ ...owner, programTitle: '' }, false);
    if (!roadmap) return [];
    const taken = new Set(
      (await this.prisma.client.projectEvaluation.findMany({ where: { enrollmentId: owner.enrollmentId, status: { not: 'cancelled' }, milestoneId: { not: null } }, select: { milestoneId: true } })).map((r) => r.milestoneId!),
    );
    return roadmap.phases.flatMap((p) => p.milestones.filter((m) => m.achievedAt && !taken.has(m.id)).map((m) => ({ id: m.id, title: m.title, phase: p.title, achievedAt: m.achievedAt! })));
  }

  async request(actor: Actor, owner: EvaluationOwner, input: { milestoneId: string | null; title: string; summary: string; note: string }): Promise<ProjectEvaluationDb> {
    const { versionId } = await this.formOf(owner.programId);
    if (!versionId) throw new BadRequestException('مدیر هنوز فرم ارزیابی پروژه‌ی این برنامه را تعیین نکرده است.');
    if (!(await this.memberIds(owner.programId)).length) throw new BadRequestException('این برنامه هنوز عضو شورای راهبردی ندارد.');
    if (input.milestoneId && !(await this.openMilestones(owner)).some((m) => m.id === input.milestoneId)) {
      throw new BadRequestException({ message: 'این نقطه‌ی عطف انجام‌شده نیست یا پیش‌تر برای ارزیابی فرستاده شده است.', fields: { milestoneId: 'نقطه‌ی عطف دیگری انتخاب کنید.' } });
    }
    const e = await this.prisma.client.projectEvaluation.create({
      data: { ...owner, milestoneId: input.milestoneId, title: input.title, summary: input.summary, note: input.note, formVersionId: versionId, requestedById: actor.id },
      include: { reviews: true },
    });
    await this.audit.record({ actorId: actor.id, action: 'project_evaluation.requested', entityType: 'company', entityId: owner.companyId, ip: actor.ip, data: { evaluationId: e.id, programId: owner.programId, milestoneId: input.milestoneId, title: input.title } });
    return e;
  }

  async list(where: Prisma.ProjectEvaluationWhereInput, take = 300): Promise<ProjectEvaluationDb[]> {
    return this.prisma.client.projectEvaluation.findMany({ where, include: { reviews: true }, orderBy: { createdAt: 'desc' }, take });
  }

  async find(id: string): Promise<ProjectEvaluationDb> {
    const e = await this.prisma.client.projectEvaluation.findUnique({ where: { id }, include: { reviews: true } });
    if (!e) throw new NotFoundException('این ارزیابی پیدا نشد.');
    return e;
  }

  /** Programs where the user is a council member now, or has a review of their own. */
  async reviewerEvaluationIds(userId: string): Promise<string[]> {
    return (await this.prisma.client.projectReview.findMany({ where: { memberId: userId }, select: { evaluationId: true } })).map((r) => r.evaluationId);
  }

  async cancel(actor: Actor, e: ProjectEvaluationDb, reason: string, expectedUpdatedAt: string): Promise<void> {
    if (e.status !== 'open') throw new ConflictException({ message: 'فقط درخواست باز را می‌شود لغو کرد.', code: 'closed' });
    if (e.reviews.some((r) => r.status === 'submitted')) throw new ConflictException({ message: 'عضوی از شورا ارزیابی را ثبت کرده است؛ درخواست دیگر لغو نمی‌شود. مدیر می‌تواند ارزیابی را با همان ارزیابی‌ها ببندد.', code: 'reviewed' });
    const { count } = await this.prisma.client.projectEvaluation.updateMany({ where: { id: e.id, status: 'open', updatedAt: new Date(expectedUpdatedAt) }, data: { status: 'cancelled', cancelReason: reason, closedById: actor.id } });
    if (!count) throw new ConflictException(STALE);
    await this.audit.record({ actorId: actor.id, action: 'project_evaluation.cancelled', entityType: 'company', entityId: e.companyId, ip: actor.ip, data: { evaluationId: e.id, reason } });
  }

  /** The admin closes with the reviews submitted so far when a member cannot take part. */
  async close(actor: Actor, e: ProjectEvaluationDb, note: string, expectedUpdatedAt: string): Promise<void> {
    if (e.status !== 'open') throw new ConflictException({ message: 'این ارزیابی باز نیست.', code: 'closed' });
    if (e.updatedAt.toISOString() !== new Date(expectedUpdatedAt).toISOString()) throw new ConflictException(STALE);
    const submitted = e.reviews.filter((r) => r.status === 'submitted');
    if (!submitted.length) throw new BadRequestException('هنوز هیچ عضوی ارزیابی را ثبت نکرده است.');
    const missing = (await this.memberIds(e.programId)).filter((id) => !submitted.some((r) => r.memberId === id));
    await this.audit.record({ actorId: actor.id, action: 'project_evaluation.closed', entityType: 'company', entityId: e.companyId, ip: actor.ip, data: { evaluationId: e.id, note, missing, submitted: submitted.length } });
    await this.settle(actor, e.id, { closedBy: actor.id, note });
  }

  // ── member reviews ────────────────────────────────────────────────────────

  async start(actor: Actor, e: ProjectEvaluationDb): Promise<string> {
    const mine = e.reviews.find((r) => r.memberId === actor.id);
    if (mine) return mine.id;
    if (!(await this.memberIds(e.programId)).includes(actor.id)) throw new ForbiddenException('فقط اعضای شورای این برنامه ارزیابی می‌کنند.');
    if (e.status !== 'open') throw new BadRequestException('این ارزیابی بسته است.');
    try {
      const r = await this.prisma.client.projectReview.create({ data: { evaluationId: e.id, memberId: actor.id, answers: {} } });
      await this.audit.record({ actorId: actor.id, action: 'project_review.started', entityType: 'company', entityId: e.companyId, ip: actor.ip, data: { evaluationId: e.id, reviewId: r.id } });
      return r.id;
    } catch (err) {
      if ((err as { code?: string }).code === 'P2002') return (await this.prisma.client.projectReview.findUniqueOrThrow({ where: { evaluationId_memberId: { evaluationId: e.id, memberId: actor.id } } })).id;
      throw err;
    }
  }

  async review(id: string): Promise<{ review: ReviewDb; evaluation: ProjectEvaluationDb }> {
    const r = await this.prisma.client.projectReview.findUnique({ where: { id } });
    if (!r) throw new NotFoundException('این ارزیابی پیدا نشد.');
    return { review: r, evaluation: await this.find(r.evaluationId) };
  }

  private async ownDraft(actorId: string, id: string): Promise<{ r: ReviewDb; e: ProjectEvaluationDb; definition: FormDefinition }> {
    const { review: r, evaluation: e } = await this.review(id);
    if (r.memberId !== actorId) throw new NotFoundException('این ارزیابی پیدا نشد.');
    if (r.status !== 'draft') throw new ConflictException({ message: 'این ارزیابی ثبت شده است و دیگر تغییر نمی‌کند.', code: 'submitted' });
    if (e.status !== 'open') throw new ConflictException({ message: 'این ارزیابی بسته شده است و ارزیابی دیگری پذیرفته نمی‌شود.', code: 'closed' });
    const form = await this.forms.version(e.formVersionId);
    if (!form) throw new NotFoundException('فرم این ارزیابی پیدا نشد.');
    return { r, e, definition: form.definition };
  }

  async save(actor: Actor, id: string, input: { answers: Answers; comment: string; expectedUpdatedAt: string }): Promise<ReviewDb> {
    const { r, definition } = await this.ownDraft(actor.id, id);
    const { count } = await this.prisma.client.projectReview.updateMany({
      where: { id: r.id, status: 'draft', updatedAt: new Date(input.expectedUpdatedAt) },
      data: { answers: keepEvaluationAnswers(definition, input.answers), comment: input.comment },
    });
    if (!count) throw new ConflictException(STALE);
    return this.prisma.client.projectReview.findUniqueOrThrow({ where: { id: r.id } });
  }

  async submit(actor: Actor, id: string, expectedUpdatedAt: string): Promise<void> {
    const { r, e, definition } = await this.ownDraft(actor.id, id);
    const answers = (r.answers ?? {}) as Answers;
    const problems = evaluationProblems('council', definition, answers, r.comment);
    if (Object.keys(problems.fields).length || problems.comment) {
      throw new BadRequestException({ message: 'ارزیابی کامل نیست: همه‌ی پرسش‌های لازم و امتیاز معیارها و جمع‌بندی را پر کنید.', fields: { ...problems.fields, ...(problems.comment ? { comment: problems.comment } : {}) } });
    }
    const score = weightedScore(definition, answers).score;
    const { count } = await this.prisma.client.projectReview.updateMany({ where: { id: r.id, status: 'draft', updatedAt: new Date(expectedUpdatedAt) }, data: { status: 'submitted', score, submittedAt: new Date() } });
    if (!count) throw new ConflictException(STALE);
    await this.audit.record({ actorId: actor.id, action: 'project_review.submitted', entityType: 'company', entityId: e.companyId, ip: actor.ip, data: { evaluationId: e.id, reviewId: r.id, score } });
    await this.settle(actor, e.id);
  }

  async discard(actor: Actor, id: string, expectedUpdatedAt: string): Promise<void> {
    const { r, e } = await this.ownDraft(actor.id, id);
    const { count } = await this.prisma.client.projectReview.deleteMany({ where: { id: r.id, status: 'draft', updatedAt: new Date(expectedUpdatedAt) } });
    if (!count) throw new ConflictException(STALE);
    await this.audit.record({ actorId: actor.id, action: 'project_review.discarded', entityType: 'company', entityId: e.companyId, ip: actor.ip, data: { evaluationId: e.id } });
  }

  /**
   * Computes the result once every current council member has submitted (or the admin closes it): the average of
   * each criterion and the weighted overall score on the averages. Written once; the status guard keeps a race
   * from writing twice.
   */
  private async settle(actor: Actor, evaluationId: string, closed?: { closedBy: string; note: string }): Promise<void> {
    const e = await this.find(evaluationId);
    if (e.status !== 'open') return;
    const submitted = e.reviews.filter((r) => r.status === 'submitted');
    if (!submitted.length) return;
    if (!closed) {
      const members = await this.memberIds(e.programId);
      if (!members.every((id) => submitted.some((r) => r.memberId === id))) return;
    }
    const form = await this.forms.version(e.formVersionId);
    if (!form) return;
    const averages = averageAnswers(scoreFields(form.definition).map((f) => f.id), submitted.map((r) => (r.answers ?? {}) as Answers));
    const score = Math.round((weightedScore(form.definition, averages).score ?? 0) * 100) / 100;
    const { count } = await this.prisma.client.projectEvaluation.updateMany({
      where: { id: e.id, status: 'open' },
      data: { status: 'completed', memberCount: submitted.length, averages, score, computedAt: new Date(), ...(closed ? { closedById: closed.closedBy, closeNote: closed.note } : {}) },
    });
    if (count) {
      await this.audit.record({ actorId: actor.id, action: 'project_evaluation.result_computed', entityType: 'company', entityId: e.companyId, ip: actor.ip, data: { evaluationId: e.id, score, members: submitted.length, closedByAdmin: !!closed } });
    }
  }

  // ── views ─────────────────────────────────────────────────────────────────

  static memberState(e: ProjectEvaluationDb, userId: string): CouncilMemberState {
    const r = e.reviews.find((x) => x.memberId === userId);
    return r ? (r.status === 'submitted' ? 'submitted' : 'draft') : 'not_started';
  }

  /** Rows for lists; the caller supplies company names (companies module) and, for council members, the viewer. */
  async rows(list: ProjectEvaluationDb[], companies: Map<string, string>, viewerId?: string): Promise<ProjectEvaluationRow[]> {
    if (!list.length) return [];
    const [titles, members, people, refs, milestones] = await Promise.all([
      this.programs.titles(list.map((e) => e.programId)),
      this.membersOf(list.map((e) => e.programId)),
      this.users.basics(list.map((e) => e.requestedById)),
      this.forms.refs(list.map((e) => e.formVersionId)),
      this.milestoneTitles(list.flatMap((e) => (e.milestoneId ? [e.milestoneId] : []))),
    ]);
    return list.map((e) => {
      const ids = members.get(e.programId) ?? [];
      const submitted = e.reviews.filter((r) => r.status === 'submitted');
      const requester = people.get(e.requestedById);
      return {
        id: e.id,
        company: { id: e.companyId, name: companies.get(e.companyId) ?? '—' },
        programId: e.programId,
        programTitle: titles.get(e.programId) ?? '—',
        title: e.title,
        milestone: e.milestoneId ? (milestones.get(e.milestoneId) ?? null) : null,
        requestedBy: requester ? { id: requester.id, fullName: requester.fullName } : null,
        requestedAt: e.createdAt.toISOString(),
        status: e.status as ProjectEvaluationStatus,
        submitted: e.status === 'completed' ? (e.memberCount ?? submitted.length) : submitted.length,
        members: e.status === 'completed' ? Math.max(e.memberCount ?? 0, ids.length) : ids.length,
        ...(viewerId ? { you: ProjectEvaluationService.memberState(e, viewerId) } : {}),
        score: e.status === 'completed' ? num(e.score) : null,
        scale: refs.get(e.formVersionId)?.scale ?? null,
        updatedAt: e.updatedAt.toISOString(),
      };
    });
  }

  private async milestoneTitles(ids: string[]): Promise<Map<string, { id: string; title: string; achievedAt: string | null }>> {
    if (!ids.length) return new Map();
    const rows = await this.prisma.client.roadmapMilestone.findMany({ where: { id: { in: [...new Set(ids)] } }, select: { id: true, title: true, achievedAt: true } });
    return new Map(rows.map((m) => [m.id, { id: m.id, title: m.title, achievedAt: m.achievedAt?.toISOString() ?? null }]));
  }

  async form(e: ProjectEvaluationDb): Promise<{ name: string; version: number; definition: FormDefinition } | null> {
    const v = await this.forms.version(e.formVersionId);
    return v ? { name: v.name, version: v.number, definition: v.definition } : null;
  }

  async result(e: ProjectEvaluationDb): Promise<ProjectEvaluationResultView | null> {
    if (e.status !== 'completed' || e.score === null || !e.computedAt) return null;
    const form = await this.forms.version(e.formVersionId);
    const averages = (e.averages ?? {}) as Record<string, number>;
    return {
      score: Number(e.score),
      scale: form?.definition.scoring ?? null,
      memberCount: e.memberCount ?? 0,
      computedAt: e.computedAt.toISOString(),
      closedEarly: !!e.closedById,
      criteria: form ? scoreFields(form.definition).map((f) => ({ id: f.id, label: f.label, weight: f.weight ?? 1, average: averages[f.id] ?? null })) : [],
    };
  }

  /** Members' progress; others' scores only once the result exists (independence, as in P-40). */
  async progress(e: ProjectEvaluationDb, viewerId: string): Promise<CouncilMemberProgress[]> {
    const current = e.status === 'open' ? await this.memberIds(e.programId) : [];
    const ids = [...new Set([...current, ...e.reviews.filter((r) => r.status === 'submitted').map((r) => r.memberId)])];
    const names = await this.users.basics(ids);
    const done = e.status === 'completed';
    return ids
      .map((id) => {
        const r = e.reviews.find((x) => x.memberId === id);
        return {
          member: { id, fullName: names.get(id)?.fullName ?? '—' },
          state: ProjectEvaluationService.memberState(e, id),
          submittedAt: r?.submittedAt?.toISOString() ?? null,
          score: done && r?.status === 'submitted' ? num(r.score) : null,
          you: id === viewerId,
        };
      })
      .sort((a, b) => Number(b.you) - Number(a.you));
  }

  /** Each member's score and comment, once the result exists. */
  async individual(e: ProjectEvaluationDb): Promise<ProjectReviewIndividual[]> {
    if (e.status !== 'completed') return [];
    const rows = e.reviews.filter((r) => r.status === 'submitted');
    const names = await this.users.basics(rows.map((r) => r.memberId));
    return rows.map((r) => ({ member: { id: r.memberId, fullName: names.get(r.memberId)?.fullName ?? '—' } as PersonRef, score: num(r.score), comment: r.comment, submittedAt: r.submittedAt?.toISOString() ?? null }));
  }

  async reviewView(actorId: string, id: string, companyName: string): Promise<ProjectReviewView> {
    const { review: r, evaluation: e } = await this.review(id);
    if (r.memberId !== actorId) throw new NotFoundException('این ارزیابی پیدا نشد.');
    const form = await this.form(e);
    if (!form) throw new NotFoundException('فرم این ارزیابی پیدا نشد.');
    const titles = await this.programs.titles([e.programId]);
    return {
      id: r.id,
      evaluationId: e.id,
      title: e.title,
      company: { id: e.companyId, name: companyName },
      programTitle: titles.get(e.programId) ?? '—',
      status: r.status === 'submitted' ? 'submitted' : 'draft',
      answers: (r.answers ?? {}) as Answers,
      comment: r.comment,
      score: num(r.score),
      updatedAt: r.updatedAt.toISOString(),
      submittedAt: r.submittedAt?.toISOString() ?? null,
      form,
      editable: r.status === 'draft' && e.status === 'open',
    };
  }
}
