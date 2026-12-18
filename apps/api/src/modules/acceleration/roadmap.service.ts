import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  roadmapProgress,
  tehranYmd,
  type CompanyRoadmapView,
  type RoadmapChangeView,
  type RoadmapOp,
  type RoadmapPhaseView,
  type RoadmapPreview,
  type RoadmapProgress,
  type TemplatePhase,
} from '@radar/contracts';
import { Prisma } from '@radar/db';
import { PrismaService } from '../../core/prisma.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';

/** The enrollment a roadmap belongs to; resolved (and access-checked) by the calling workspace. */
export interface RoadmapOwner {
  enrollmentId: string;
  companyId: string;
  programId: string;
  programTitle: string;
}

const STALE = 'نقشه‌ی راه این شرکت در این فاصله تغییر کرده است. صفحه را دوباره باز کنید.';
const ymd = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);
const day = (s: string | null) => (s ? new Date(`${s}T00:00:00Z`) : null);
const strings = (v: Prisma.JsonValue): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const milestonesOf = (v: Prisma.JsonValue): { title: string; dueOn: string | null }[] =>
  Array.isArray(v) ? v.flatMap((m) => (m && typeof m === 'object' && !Array.isArray(m) && typeof m.title === 'string' ? [{ title: m.title, dueOn: typeof m.dueOn === 'string' ? m.dueOn : null }] : [])) : [];

const ROADMAP_INCLUDE = {
  phases: {
    where: { deletedAt: null },
    orderBy: { position: 'asc' },
    include: { objectives: { where: { deletedAt: null }, orderBy: { position: 'asc' } }, milestones: { where: { deletedAt: null }, orderBy: { position: 'asc' } } },
  },
} as const satisfies Prisma.CompanyRoadmapInclude;
type RoadmapRow = Prisma.CompanyRoadmapGetPayload<{ include: typeof ROADMAP_INCLUDE }>;

/**
 * Acceleration › roadmaps (6.1, P-42). Public service: the program template and each participant company's
 * copy. Callers resolve and check the enrollment; this service never reads another module's tables.
 */
@Injectable()
export class RoadmapService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UserDirectoryService,
  ) {}

  // ─── Template ──────────────────────────────────────────────────────────────

  async template(programId: string): Promise<{ phases: TemplatePhase[]; version: string }> {
    const rows = await this.prisma.client.programPhase.findMany({ where: { programId }, orderBy: { position: 'asc' } });
    const version = rows.reduce((m, r) => (r.updatedAt.toISOString() > m ? r.updatedAt.toISOString() : m), '');
    return {
      version,
      phases: rows.map((r) => ({ title: r.title, description: r.description, objectives: strings(r.objectives), deliverables: strings(r.deliverables), milestones: milestonesOf(r.milestones), startsOn: ymd(r.startsOn), endsOn: ymd(r.endsOn) })),
    };
  }

  /** Replace the template. Existing company roadmaps keep their own copy (nothing is silently overwritten). */
  async saveTemplate(programId: string, phases: TemplatePhase[], version: string) {
    await this.prisma.client.$transaction(async (tx) => {
      const rows = await tx.programPhase.findMany({ where: { programId }, select: { updatedAt: true } });
      const current = rows.reduce((m, r) => (r.updatedAt.toISOString() > m ? r.updatedAt.toISOString() : m), '');
      if (current !== version) throw new ConflictException('نقشه‌ی راه این برنامه در این فاصله تغییر کرده است. صفحه را دوباره باز کنید.');
      await tx.programPhase.deleteMany({ where: { programId } });
      if (phases.length) {
        const now = new Date();
        await tx.programPhase.createMany({
          data: phases.map((p, i) => ({ programId, position: i, title: p.title, description: p.description, objectives: p.objectives, deliverables: p.deliverables, milestones: p.milestones, startsOn: day(p.startsOn), endsOn: day(p.endsOn), updatedAt: now })),
        });
      }
    });
  }

  async companyRoadmapCount(programId: string): Promise<number> {
    return this.prisma.client.companyRoadmap.count({ where: { programId } });
  }

  async preview(programId: string, programTitle: string): Promise<RoadmapPreview> {
    const { phases } = await this.template(programId);
    return { programTitle, phases: phases.map((p) => ({ title: p.title, objectives: p.objectives })) };
  }

  // ─── Company roadmap ───────────────────────────────────────────────────────

  private async load(enrollmentId: string): Promise<RoadmapRow | null> {
    return this.prisma.client.companyRoadmap.findUnique({ where: { enrollmentId }, include: ROADMAP_INCLUDE });
  }

  private view(r: RoadmapRow, programTitle: string, now = new Date()): CompanyRoadmapView {
    const today = tehranYmd(now);
    const currentIndex = r.phases.findIndex((p) => p.id === r.currentPhaseId);
    const phases: RoadmapPhaseView[] = r.phases.map((p, i) => ({
      id: p.id,
      title: p.title,
      description: p.description,
      deliverables: strings(p.deliverables),
      startsOn: ymd(p.startsOn),
      endsOn: ymd(p.endsOn),
      state: currentIndex < 0 ? 'upcoming' : i < currentIndex ? 'done' : i === currentIndex ? 'current' : 'upcoming',
      objectives: p.objectives.map((o) => ({ id: o.id, title: o.title, outcome: o.outcome, achievedAt: o.achievedAt?.toISOString() ?? null })),
      milestones: p.milestones.map((m) => {
        const dueOn = ymd(m.dueOn);
        return { id: m.id, title: m.title, dueOn, achievedAt: m.achievedAt?.toISOString() ?? null, overdue: !m.achievedAt && !!dueOn && dueOn < today };
      }),
    }));
    return { id: r.id, programTitle, currentPhaseId: currentIndex < 0 ? null : r.currentPhaseId, phases, progress: roadmapProgress(phases), updatedAt: r.updatedAt.toISOString() };
  }

  /**
   * The company's roadmap. An accepted company's roadmap is created from the program template the first time
   * anyone opens it; without a template it stays null until a coach starts one.
   */
  async ensure(owner: RoadmapOwner, create: boolean): Promise<CompanyRoadmapView | null> {
    const found = await this.load(owner.enrollmentId);
    if (found) return this.view(found, owner.programTitle);
    if (!create) return null;
    const { phases } = await this.template(owner.programId);
    if (!phases.length) return null;
    await this.createFrom(owner, phases, null);
    const r = await this.load(owner.enrollmentId);
    return r ? this.view(r, owner.programTitle) : null;
  }

  private async createFrom(owner: RoadmapOwner, phases: TemplatePhase[], actorId: string | null) {
    try {
      await this.prisma.client.$transaction(async (tx) => {
        const roadmap = await tx.companyRoadmap.create({ data: { enrollmentId: owner.enrollmentId, companyId: owner.companyId, programId: owner.programId } });
        let first: string | null = null;
        for (const [i, p] of phases.entries()) {
          const phase = await tx.roadmapPhase.create({
            data: {
              roadmapId: roadmap.id,
              position: i,
              title: p.title,
              description: p.description,
              deliverables: p.deliverables,
              startsOn: day(p.startsOn),
              endsOn: day(p.endsOn),
              objectives: { create: p.objectives.map((title, j) => ({ position: j, title })) },
              milestones: { create: p.milestones.map((m, j) => ({ position: j, title: m.title, dueOn: day(m.dueOn) })) },
            },
          });
          first ??= phase.id;
        }
        await tx.companyRoadmap.update({ where: { id: roadmap.id }, data: { currentPhaseId: first } });
        await tx.roadmapChange.create({
          data: { roadmapId: roadmap.id, actorId, kind: 'roadmap.created', summary: phases.length ? `نقشه‌ی راه از الگوی برنامه با ${phases.length} فاز ساخته شد` : 'نقشه‌ی راه خالی ساخته شد' },
        });
      });
    } catch (e) {
      // Two first visits at once: the other one created it.
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')) throw e;
    }
  }

  async changes(roadmapId: string): Promise<RoadmapChangeView[]> {
    const rows = await this.prisma.client.roadmapChange.findMany({ where: { roadmapId }, orderBy: { at: 'desc' }, take: 100 });
    const people = await this.users.basics(rows.flatMap((r) => (r.actorId ? [r.actorId] : [])));
    return rows.map((r) => {
      const p = r.actorId ? people.get(r.actorId) : null;
      return { id: r.id, summary: r.summary, reason: r.reason, by: p ? { id: p.id, fullName: p.fullName } : null, at: r.at.toISOString() };
    });
  }

  /** Progress of several enrollments' roadmaps, for lists. */
  async summaries(enrollmentIds: string[]): Promise<Map<string, { currentPhase: string | null; progress: RoadmapProgress; updatedAt: string }>> {
    if (!enrollmentIds.length) return new Map();
    const rows = await this.prisma.client.companyRoadmap.findMany({ where: { enrollmentId: { in: enrollmentIds } }, include: ROADMAP_INCLUDE });
    return new Map(
      rows.map((r) => {
        const v = this.view(r, '');
        return [r.enrollmentId, { currentPhase: v.phases.find((p) => p.state === 'current')?.title ?? null, progress: v.progress, updatedAt: v.updatedAt }];
      }),
    );
  }

  /** Apply one coach edit; returns a summary for the audit log. */
  async apply(actorId: string, owner: RoadmapOwner, version: string, op: RoadmapOp): Promise<{ kind: string; summary: string }> {
    const found = await this.load(owner.enrollmentId);
    if (op.op === 'start') {
      if (found) throw new ConflictException('نقشه‌ی راه این شرکت قبلاً ساخته شده است.');
      const { phases } = await this.template(owner.programId);
      await this.createFrom(owner, phases, actorId);
      return { kind: 'roadmap.created', summary: 'نقشه‌ی راه ساخته شد' };
    }
    if (!found) throw new NotFoundException('این شرکت هنوز نقشه‌ی راه ندارد.');
    if (found.updatedAt.toISOString() !== version) throw new ConflictException(STALE);
    const phase = (id: string) => {
      const p = found.phases.find((x) => x.id === id);
      if (!p) throw new NotFoundException('این فاز پیدا نشد.');
      return p;
    };
    const objective = (id: string) => {
      for (const p of found.phases) {
        const o = p.objectives.find((x) => x.id === id);
        if (o) return { p, o };
      }
      throw new NotFoundException('این هدف پیدا نشد.');
    };
    const milestone = (id: string) => {
      for (const p of found.phases) {
        const m = p.milestones.find((x) => x.id === id);
        if (m) return { p, m };
      }
      throw new NotFoundException('این نقطه‌ی عطف پیدا نشد.');
    };
    const reasonOf = (r: string | undefined) => (r && r.length ? r : null);
    const now = new Date();

    return this.prisma.client.$transaction(async (tx) => {
      // Bump the roadmap's version first, and make sure nobody else did in between.
      const bumped = await tx.companyRoadmap.updateMany({ where: { id: found.id, updatedAt: found.updatedAt }, data: { updatedAt: now } });
      if (!bumped.count) throw new ConflictException(STALE);
      const log = async (kind: string, summary: string, reason: string | null, before?: unknown, after?: unknown) => {
        await tx.roadmapChange.create({ data: { roadmapId: found.id, actorId, kind, summary, reason, before: (before ?? undefined) as Prisma.InputJsonValue | undefined, after: (after ?? undefined) as Prisma.InputJsonValue | undefined } });
        return { kind, summary };
      };
      switch (op.op) {
        case 'phase.add': {
          if (found.phases.length >= 12) throw new BadRequestException('نقشه‌ی راه حداکثر ۱۲ فاز دارد.');
          const position = (found.phases.at(-1)?.position ?? -1) + 1;
          const p = await tx.roadmapPhase.create({ data: { roadmapId: found.id, position, title: op.title, description: op.description, deliverables: op.deliverables, startsOn: day(op.startsOn), endsOn: day(op.endsOn) } });
          if (!found.currentPhaseId) await tx.companyRoadmap.update({ where: { id: found.id }, data: { currentPhaseId: p.id } });
          return log('phase.added', `فاز «${op.title}» اضافه شد`, reasonOf(op.reason), null, { title: op.title });
        }
        case 'phase.update': {
          const p = phase(op.phaseId);
          const before = { title: p.title, description: p.description, deliverables: strings(p.deliverables), startsOn: ymd(p.startsOn), endsOn: ymd(p.endsOn) };
          const after = { title: op.title, description: op.description, deliverables: op.deliverables, startsOn: op.startsOn, endsOn: op.endsOn };
          const datesChanged = before.startsOn !== after.startsOn || before.endsOn !== after.endsOn;
          if (datesChanged && !reasonOf(op.reason)) throw new BadRequestException({ message: 'تغییر زمان فاز دلیل لازم دارد.', fields: { reason: 'دلیل تغییر زمان‌بندی را بنویسید.' } });
          await tx.roadmapPhase.update({ where: { id: p.id }, data: { title: op.title, description: op.description, deliverables: op.deliverables, startsOn: day(op.startsOn), endsOn: day(op.endsOn) } });
          return log('phase.updated', datesChanged ? `زمان‌بندی فاز «${op.title}» تغییر کرد` : `فاز «${op.title}» ویرایش شد`, reasonOf(op.reason), before, after);
        }
        case 'phase.remove': {
          const p = phase(op.phaseId);
          await tx.roadmapPhase.update({ where: { id: p.id }, data: { deletedAt: now } });
          if (found.currentPhaseId === p.id) {
            const rest = found.phases.filter((x) => x.id !== p.id);
            const next = rest.find((x) => x.position > p.position) ?? rest.at(-1) ?? null;
            await tx.companyRoadmap.update({ where: { id: found.id }, data: { currentPhaseId: next?.id ?? null } });
          }
          return log('phase.removed', `فاز «${p.title}» حذف شد`, op.reason, { title: p.title });
        }
        case 'phase.move': {
          const i = found.phases.findIndex((x) => x.id === op.phaseId);
          if (i < 0) throw new NotFoundException('این فاز پیدا نشد.');
          const j = op.direction === 'up' ? i - 1 : i + 1;
          const other = found.phases[j];
          if (!other) throw new BadRequestException('این فاز جابه‌جا نمی‌شود.');
          const p = found.phases[i]!;
          await tx.roadmapPhase.update({ where: { id: p.id }, data: { position: other.position } });
          await tx.roadmapPhase.update({ where: { id: other.id }, data: { position: p.position } });
          return log('phase.moved', `ترتیب فاز «${p.title}» تغییر کرد`, null);
        }
        case 'phase.current': {
          const p = phase(op.phaseId);
          if (found.currentPhaseId === p.id) throw new BadRequestException('این فاز همین حالا فاز فعلی است.');
          await tx.companyRoadmap.update({ where: { id: found.id }, data: { currentPhaseId: p.id } });
          return log('phase.current', `فاز فعلی «${p.title}» شد`, reasonOf(op.reason));
        }
        case 'objective.add': {
          const p = phase(op.phaseId);
          if (p.objectives.length >= 15) throw new BadRequestException('هر فاز حداکثر ۱۵ هدف دارد.');
          await tx.roadmapObjective.create({ data: { phaseId: p.id, position: (p.objectives.at(-1)?.position ?? -1) + 1, title: op.title, outcome: op.outcome } });
          return log('objective.added', `هدف «${op.title}» به فاز «${p.title}» اضافه شد`, reasonOf(op.reason), null, { title: op.title, outcome: op.outcome });
        }
        case 'objective.update': {
          const { p, o } = objective(op.objectiveId);
          await tx.roadmapObjective.update({ where: { id: o.id }, data: { title: op.title, outcome: op.outcome } });
          return log('objective.updated', `هدف «${op.title}» در فاز «${p.title}» ویرایش شد`, reasonOf(op.reason), { title: o.title, outcome: o.outcome }, { title: op.title, outcome: op.outcome });
        }
        case 'objective.remove': {
          const { p, o } = objective(op.objectiveId);
          await tx.roadmapObjective.update({ where: { id: o.id }, data: { deletedAt: now } });
          return log('objective.removed', `هدف «${o.title}» از فاز «${p.title}» حذف شد`, op.reason, { title: o.title });
        }
        case 'objective.achieved': {
          const { o } = objective(op.objectiveId);
          if (!!o.achievedAt === op.achieved) throw new BadRequestException('وضعیت این هدف همین است.');
          await tx.roadmapObjective.update({ where: { id: o.id }, data: { achievedAt: op.achieved ? now : null } });
          return log(op.achieved ? 'objective.achieved' : 'objective.reopened', op.achieved ? `هدف «${o.title}» محقق شد` : `هدف «${o.title}» دوباره باز شد`, null);
        }
        case 'milestone.add': {
          const p = phase(op.phaseId);
          if (p.milestones.length >= 15) throw new BadRequestException('هر فاز حداکثر ۱۵ نقطه‌ی عطف دارد.');
          await tx.roadmapMilestone.create({ data: { phaseId: p.id, position: (p.milestones.at(-1)?.position ?? -1) + 1, title: op.title, dueOn: day(op.dueOn) } });
          return log('milestone.added', `نقطه‌ی عطف «${op.title}» به فاز «${p.title}» اضافه شد`, reasonOf(op.reason), null, { title: op.title, dueOn: op.dueOn });
        }
        case 'milestone.update': {
          const { m } = milestone(op.milestoneId);
          const dueChanged = ymd(m.dueOn) !== op.dueOn;
          if (dueChanged && m.dueOn && !reasonOf(op.reason)) throw new BadRequestException({ message: 'تغییر مهلت دلیل لازم دارد.', fields: { reason: 'دلیل تغییر مهلت را بنویسید.' } });
          await tx.roadmapMilestone.update({ where: { id: m.id }, data: { title: op.title, dueOn: day(op.dueOn) } });
          return log('milestone.updated', dueChanged ? `مهلت «${op.title}» تغییر کرد` : `نقطه‌ی عطف «${op.title}» ویرایش شد`, reasonOf(op.reason), { title: m.title, dueOn: ymd(m.dueOn) }, { title: op.title, dueOn: op.dueOn });
        }
        case 'milestone.remove': {
          const { p, m } = milestone(op.milestoneId);
          await tx.roadmapMilestone.update({ where: { id: m.id }, data: { deletedAt: now } });
          return log('milestone.removed', `نقطه‌ی عطف «${m.title}» از فاز «${p.title}» حذف شد`, op.reason, { title: m.title, dueOn: ymd(m.dueOn) });
        }
        case 'milestone.achieved': {
          const { m } = milestone(op.milestoneId);
          if (!!m.achievedAt === op.achieved) throw new BadRequestException('وضعیت این نقطه‌ی عطف همین است.');
          await tx.roadmapMilestone.update({ where: { id: m.id }, data: { achievedAt: op.achieved ? now : null } });
          return log(op.achieved ? 'milestone.achieved' : 'milestone.reopened', op.achieved ? `نقطه‌ی عطف «${m.title}» محقق شد` : `نقطه‌ی عطف «${m.title}» دوباره باز شد`, null);
        }
      }
    });
  }
}
