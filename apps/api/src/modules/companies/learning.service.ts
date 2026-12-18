import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { CompanyCourseView, CompanyLearningView, CompanyLessonView, CompanyResourcesView, StaffLearningView } from '@radar/contracts';
import { AccessService } from '../access/access.service.js';
import { AuditService } from '../audit/audit.service.js';
import { EntitlementsService } from '../finance/entitlements.js';
import { CompaniesService } from './companies.service.js';
import { LearningService, type Learner } from '../learning/learning.service.js';
import { ProgramsService } from '../programs/programs.module.js';
import { CompanyRoadmapsService } from './roadmaps.service.js';

const NO_ENROLLMENT = '00000000-0000-0000-0000-000000000000';

/**
 * Company › Program & Learning › learning center (Company spec §13.3 B/C, 6.2a, P-45). This module owns enrollments and
 * the lifecycle, so it decides who the learner is: participants learn (active), graduates read their history
 * (archived), registered and applicant companies see the course list of the program only (preview).
 */
@Injectable()
export class CompanyLearningService {
  constructor(
    private readonly learning: LearningService,
    private readonly access: AccessService,
    private readonly programs: ProgramsService,
    private readonly audit: AuditService,
    private readonly roadmaps: CompanyRoadmapsService,
    private readonly companies: CompaniesService,
    private readonly entitlements: EntitlementsService,
  ) {}

  /**
   * Courses the company bought outside its program (P-57): open at any lifecycle level, progress kept per company.
   * A bought course that is also in the participant's program is learned there instead.
   */
  private async purchasedLearner(userId: string, program: Learner | null): Promise<Learner | null> {
    const company = (await this.companies.membershipsFor([userId])).get(userId);
    if (!company) return null;
    let ids = await this.entitlements.courseIds(company.id);
    if (ids.length && program && program.state !== 'preview') {
      const included = new Set(await this.learning.programCourseIds(program.programId));
      ids = ids.filter((id) => !included.has(id));
    }
    return ids.length ? { enrollmentId: company.id, programId: NO_ENROLLMENT, programTitle: null, state: 'active', courseIds: ids } : null;
  }

  /** The learner for one course: the purchase if the course was bought outside the program, else the program. */
  private async learnerFor(userId: string, courseId: string): Promise<Learner> {
    const l = await this.learner(userId);
    const p = await this.purchasedLearner(userId, l);
    if (p?.courseIds?.includes(courseId)) return p;
    return this.open(userId, l);
  }

  private async learner(userId: string): Promise<Learner | null> {
    const { ctx, enrollment } = await this.access.context(userId, 'company');
    const position = ctx.lifecycle ?? 'registered';
    if (enrollment && (position === 'participant' || position === 'graduated')) {
      return { enrollmentId: enrollment.enrollmentId, programId: enrollment.programId, programTitle: enrollment.programTitle ?? null, state: position === 'participant' ? 'active' : 'archived' };
    }
    const programId = enrollment?.programId ?? (await this.programs.publicPrograms('current'))[0]?.id ?? null;
    if (!programId) return null;
    const titles = await this.programs.titles([programId]);
    return { enrollmentId: NO_ENROLLMENT, programId, programTitle: titles.get(programId) ?? null, state: 'preview' };
  }

  async view(userId: string): Promise<CompanyLearningView> {
    const l = await this.learner(userId);
    const p = await this.purchasedLearner(userId, l);
    const purchased = p ? (await this.learning.learning(p)).courses : [];
    if (!l) return { state: 'preview', programTitle: null, courses: [], totals: { courses: 0, completed: 0, lessons: 0, done: 0 }, resources: 0, purchased };
    return { ...(await this.learning.learning(l)), purchased };
  }

  private async open(userId: string, known?: Learner | null): Promise<Learner> {
    const l = known === undefined ? await this.learner(userId) : known;
    if (!l || l.state === 'preview') throw new ForbiddenException('دوره‌ها و منابع آموزشی بعد از پذیرش در برنامه باز می‌شوند.');
    return l;
  }

  async course(userId: string, courseId: string): Promise<CompanyCourseView> {
    return this.learning.companyCourse(await this.learnerFor(userId, courseId), courseId);
  }

  async lesson(userId: string, courseId: string, lessonId: string): Promise<CompanyLessonView> {
    return this.learning.companyLesson(await this.learnerFor(userId, courseId), courseId, lessonId);
  }

  async complete(actor: { id: string; ip: string | null }, courseId: string, lessonId: string): Promise<CompanyLessonView> {
    const l = await this.learnerFor(actor.id, courseId);
    const r = await this.learning.complete(l, actor.id, courseId, lessonId);
    if (r.created) {
      await this.audit.record({ actorId: actor.id, action: r.courseCompleted ? 'course.completed' : 'lesson.completed', entityType: l.programId === NO_ENROLLMENT ? 'company' : 'enrollment', entityId: l.enrollmentId, ip: actor.ip, data: { courseId, lessonId, course: r.courseTitle, lesson: r.lessonTitle } });
    }
    return this.learning.companyLesson(l, courseId, lessonId);
  }

  async attempt(actor: { id: string; ip: string | null }, courseId: string, lessonId: string, answers: Record<string, string[]>): Promise<CompanyLessonView> {
    const l = await this.learnerFor(actor.id, courseId);
    const r = await this.learning.attempt(l, actor.id, courseId, lessonId, answers);
    await this.audit.record({ actorId: actor.id, action: 'quiz.attempted', entityType: l.programId === NO_ENROLLMENT ? 'company' : 'enrollment', entityId: l.enrollmentId, ip: actor.ip, data: { courseId, lessonId, lesson: r.lessonTitle, score: r.score, passed: r.passed } });
    if (r.passed) {
      await this.audit.record({ actorId: actor.id, action: r.courseCompleted ? 'course.completed' : 'lesson.completed', entityType: l.programId === NO_ENROLLMENT ? 'company' : 'enrollment', entityId: l.enrollmentId, ip: actor.ip, data: { courseId, lessonId, course: r.courseTitle, lesson: r.lessonTitle } });
    }
    return this.learning.companyLesson(l, courseId, lessonId);
  }

  /** Coach › Monitoring › one company's learning (P-46): courses, lessons done and quiz results. */
  async staff(userId: string, companyId: string): Promise<StaffLearningView> {
    const { e, title } = await this.roadmaps.coachEnrollment(userId, companyId);
    const l: Learner = { enrollmentId: e.id, programId: e.programId, programTitle: title, state: e.subStatus === 'graduated' ? 'archived' : 'active' };
    const [courses, summary] = await Promise.all([this.learning.staffCourses(l), this.learning.summary({ ...l, state: 'active' })]);
    return { companyId, companyName: e.company.name, programTitle: title, graduated: e.subStatus === 'graduated', courses, summary };
  }

  async resources(userId: string): Promise<CompanyResourcesView> {
    return this.learning.companyResources(await this.open(userId));
  }

  async file(userId: string, resourceId: string, range: string | undefined) {
    const l = await this.learner(userId);
    if (l && l.state !== 'preview') {
      try {
        return await this.learning.openForLearner(l, resourceId, range);
      } catch (e) {
        if (!(e instanceof NotFoundException)) throw e;
      }
    }
    const p = await this.purchasedLearner(userId, l);
    if (!p) throw l && l.state !== 'preview' ? new NotFoundException('این منبع در دسترس نیست.') : new ForbiddenException('منابع آموزشی بعد از پذیرش در برنامه باز می‌شوند.');
    return this.learning.openForLearner(p, resourceId, range);
  }
}
