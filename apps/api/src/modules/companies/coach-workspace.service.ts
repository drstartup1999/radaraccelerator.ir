import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import {
  DECISION_REASON_LABELS,
  applicantForm,
  COACH_COMPANIES_PAGE_SIZE,
  coachStatusOf,
  enrollmentStateLabel,
  type Answers,
  type CoachCompanyDetail,
  type CoachCompanyPage,
  type CoachCompanyQuery,
  type CoachCompanyRow,
  type CoachCompanyStatus,
  type CoachDashboard,
  type CompanyNote,
  type LifecycleLevel,
  type LifecycleSubStatus,
  type PersonalNote,
} from '@radar/contracts';
import type { Prisma } from '@radar/db';
import { ReportService } from '../acceleration/report.service.js';
import { TaskService } from '../acceleration/task.service.js';
import { reviewQueue } from './report-helpers.js';
import { PrismaService } from '../../core/prisma.service.js';
import { ApplicationsService } from '../admission/applications.service.js';
import { AuditService } from '../audit/audit.service.js';
import { FilesService } from '../files/files.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';
import { ProgramsService } from '../programs/programs.module.js';
import { CoachAdmissionService } from './coach-admission.service.js';
import { CompanyDocumentsService } from './company-documents.service.js';
import { CompanyWorkspaceService } from './company-workspace.service.js';

type Actor = { id: string; ip: string | null };
const VISIBLE: Prisma.EnrollmentWhereInput = { level: { in: ['applicant', 'accepted'] } };
const ENROLLMENT_INCLUDE = { coaches: { where: { untilAt: null } } } as const;
type EnrollmentRow = Prisma.EnrollmentGetPayload<{ include: typeof ENROLLMENT_INCLUDE }>;

function statusWhere(status: CoachCompanyStatus): Prisma.EnrollmentWhereInput {
  switch (status) {
    case 'admission':
      return { level: 'applicant', subStatus: 'active' };
    case 'active':
      return { level: 'accepted', subStatus: 'active' };
    case 'graduated':
      return { subStatus: 'graduated' };
    case 'closed':
      return { subStatus: { in: ['rejected', 'withdrawn'] } };
  }
}

const REASON_LABEL: Record<string, string> = { 'application.submitted': 'با ارسال درخواست', 'admission.accepted': 'با اعلام نتیجه‌ی پذیرش', 'admission.conditional': 'با اعلام پذیرش مشروط', 'admission.rejected': 'با اعلام نتیجه‌ی پذیرش', 'admission.conditions_met': 'با تأیید شرط‌های پذیرش' };

/**
 * Coach workspace › Dashboard and Companies & Profiles (Coach spec §3.1–3.2, P-37).
 * Scope (D-06): companies enrolled, from application onwards, in a program whose staff includes the coach
 * as coach. Coaches work as one team, so all of them see the same companies and internal notes; quick notes
 * are personal. Coaches read company documents but never change them.
 */
@Injectable()
export class CoachWorkspaceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly programs: ProgramsService,
    private readonly applications: ApplicationsService,
    private readonly users: UserDirectoryService,
    private readonly company: CompanyWorkspaceService,
    private readonly documents: CompanyDocumentsService,
    private readonly files: FilesService,
    private readonly audit: AuditService,
    private readonly admission: CoachAdmissionService,
    private readonly tasks: TaskService,
    private readonly reports: ReportService,
  ) {}

  private async scope(userId: string) {
    const programs = await this.programs.staffPrograms(userId, 'coach');
    return { programs, programIds: programs.map((p) => p.id), titles: new Map(programs.map((p) => [p.id, p.title])) };
  }

  /** The company's enrollments the coach may see; none means the company does not exist for this coach. */
  private async visibleEnrollments(userId: string, companyId: string) {
    const s = await this.scope(userId);
    const rows = await this.prisma.client.enrollment.findMany({
      where: { companyId, programId: { in: s.programIds }, ...VISIBLE },
      include: { ...ENROLLMENT_INCLUDE, history: { orderBy: { at: 'desc' }, take: 20 } },
      orderBy: { updatedAt: 'desc' },
    });
    if (!rows.length) throw new NotFoundException('این شرکت پیدا نشد.');
    return { ...s, rows };
  }

  private async rows(userId: string, list: (EnrollmentRow & { company: { id: string; name: string; sector: string | null; profile: unknown; _count: { members: number } } })[], titles: Map<string, string>): Promise<CoachCompanyRow[]> {
    const people = await this.users.basics(list.flatMap((e) => e.coaches.map((c) => c.coachUserId)));
    return list.map((e) => {
      const profile = (e.company.profile ?? {}) as { city?: string };
      return {
        id: e.company.id,
        name: e.company.name,
        sector: e.company.sector,
        city: typeof profile.city === 'string' && profile.city ? profile.city : null,
        memberCount: e.company._count.members,
        mine: e.coaches.some((c) => c.coachUserId === userId),
        enrollment: {
          id: e.id,
          programId: e.programId,
          programTitle: titles.get(e.programId) ?? '—',
          level: e.level as LifecycleLevel,
          subStatus: e.subStatus as LifecycleSubStatus,
          status: coachStatusOf(e.level as LifecycleLevel, e.subStatus as LifecycleSubStatus) ?? 'admission',
          coaches: e.coaches.map((c) => ({ id: c.coachUserId, fullName: people.get(c.coachUserId)?.fullName ?? '—' })),
          updatedAt: e.updatedAt.toISOString(),
        },
      };
    });
  }

  async list(userId: string, q: CoachCompanyQuery): Promise<CoachCompanyPage> {
    const { programs, programIds, titles } = await this.scope(userId);
    const inPrograms: Prisma.EnrollmentWhereInput = { programId: q.program !== 'all' && programIds.includes(q.program) ? q.program : { in: programIds }, ...VISIBLE };
    const where: Prisma.EnrollmentWhereInput = {
      ...inPrograms,
      ...(q.status !== 'all' ? statusWhere(q.status) : {}),
      ...(q.mine === '1' ? { coaches: { some: { coachUserId: userId, untilAt: null } } } : {}),
      ...(q.q ? { company: { name: { contains: q.q, mode: 'insensitive' } } } : {}),
    };
    const [total, list, ...counts] = await Promise.all([
      this.prisma.client.enrollment.count({ where }),
      this.prisma.client.enrollment.findMany({
        where,
        include: { ...ENROLLMENT_INCLUDE, company: { select: { id: true, name: true, sector: true, profile: true, _count: { select: { members: { where: { inviteStatus: 'active' } } } } } } },
        orderBy: q.sort === 'name' ? [{ company: { name: 'asc' } }] : [{ updatedAt: 'desc' }],
        skip: (q.page - 1) * COACH_COMPANIES_PAGE_SIZE,
        take: COACH_COMPANIES_PAGE_SIZE,
      }),
      ...(['admission', 'active', 'graduated', 'closed'] as const).map((st) => this.prisma.client.enrollment.count({ where: { ...inPrograms, ...statusWhere(st) } })),
    ]);
    return {
      items: await this.rows(userId, list, titles),
      total,
      page: q.page,
      pageSize: COACH_COMPANIES_PAGE_SIZE,
      programs,
      counts: { admission: counts[0]!, active: counts[1]!, graduated: counts[2]!, closed: counts[3]! },
    };
  }

  async dashboard(userId: string): Promise<CoachDashboard> {
    const { programs, programIds, titles } = await this.scope(userId);
    const base: Prisma.EnrollmentWhereInput = { programId: { in: programIds }, ...VISIBLE };
    const [me, total, admission, active, graduated, mine, recent, notes] = await Promise.all([
      this.users.basics([userId]),
      this.prisma.client.enrollment.count({ where: base }),
      this.prisma.client.enrollment.count({ where: { ...base, ...statusWhere('admission') } }),
      this.prisma.client.enrollment.count({ where: { ...base, ...statusWhere('active') } }),
      this.prisma.client.enrollment.count({ where: { ...base, ...statusWhere('graduated') } }),
      this.prisma.client.enrollment.findMany({
        where: { ...base, subStatus: 'active', coaches: { some: { coachUserId: userId, untilAt: null } } },
        include: { ...ENROLLMENT_INCLUDE, company: { select: { id: true, name: true, sector: true, profile: true, _count: { select: { members: { where: { inviteStatus: 'active' } } } } } } },
        orderBy: { updatedAt: 'desc' },
        take: 6,
      }),
      this.applications.recentSubmitted(programIds, 5),
      this.notes(userId),
    ]);
    const reviews = await reviewQueue(this.prisma, this.tasks, this.reports, programIds, 5);
    const companies = await this.prisma.client.company.findMany({ where: { id: { in: recent.map((a) => a.companyId) } }, select: { id: true, name: true } });
    const names = new Map(companies.map((c) => [c.id, c.name]));
    return {
      you: { fullName: me.get(userId)?.fullName ?? '' },
      stats: { total, admission, active, graduated },
      mine: await this.rows(userId, mine, titles),
      newApplications: recent
        .filter((a) => names.has(a.companyId) && a.submittedAt)
        .map((a) => ({ company: { id: a.companyId, name: names.get(a.companyId)! }, programTitle: titles.get(a.programId) ?? '—', submittedAt: a.submittedAt!.toISOString() })),
      notes,
      programs,
      awaitingReview: reviews.items,
      reviewCount: reviews.total,
    };
  }

  async detail(userId: string, companyId: string): Promise<CoachCompanyDetail> {
    const { rows, titles, programIds } = await this.visibleEnrollments(userId, companyId);
    const c = await this.prisma.client.company.findUniqueOrThrow({ where: { id: companyId }, include: { members: { where: { inviteStatus: 'active' }, orderBy: [{ memberRole: 'asc' }, { createdAt: 'asc' }] } } });
    const apps = (await this.applications.forCompany(companyId)).filter((a) => a.status === 'submitted' && programIds.includes(a.programId));
    const app = apps.sort((a, b) => (b.submittedAt?.getTime() ?? 0) - (a.submittedAt?.getTime() ?? 0))[0];
    const [form, notes, documents, admission, people] = await Promise.all([
      app ? this.applications.formVersion(app.formVersionId) : null,
      this.companyNotes(userId, companyId),
      this.documents.documentsOf(companyId, { viewerId: userId, isOwner: false, canUpload: false, includeDraft: false }),
      this.admission.view(userId, companyId),
      this.users.basics([
        ...c.members.map((m) => m.userId),
        ...rows.flatMap((e) => [...e.coaches.map((x) => x.coachUserId), ...e.history.map((h) => h.actorId).filter((x): x is string => !!x)]),
        ...(app?.submittedById ? [app.submittedById] : []),
      ]),
    ]);
    const name = (id: string | null) => (id ? (people.get(id)?.fullName ?? null) : null);
    const memberRows = await this.prisma.client.user.findMany({ where: { id: { in: c.members.map((m) => m.userId) } }, select: { id: true, mobile: true } });
    const mobiles = new Map(memberRows.map((u) => [u.id, u.mobile]));

    const enrollments = rows.map((e) => ({
      id: e.id,
      programId: e.programId,
      programTitle: titles.get(e.programId) ?? '—',
      level: e.level as LifecycleLevel,
      subStatus: e.subStatus as LifecycleSubStatus,
      status: coachStatusOf(e.level as LifecycleLevel, e.subStatus as LifecycleSubStatus) ?? 'admission',
      coaches: e.coaches.map((x) => ({ id: x.coachUserId, fullName: name(x.coachUserId) ?? '—' })),
      updatedAt: e.updatedAt.toISOString(),
      history: e.history.map((h) => {
        const [level, sub] = h.toState.split(':') as [LifecycleLevel, LifecycleSubStatus];
        return { label: enrollmentStateLabel(level, sub ?? 'active'), at: h.at.toISOString(), reason: h.reason ? (REASON_LABEL[h.reason] ?? null) : null };
      }),
    }));

    const activity: CoachCompanyDetail['activity'] = [];
    for (const e of rows) {
      const program = titles.get(e.programId) ?? '—';
      for (const h of e.history) {
        const [level, sub] = h.toState.split(':') as [LifecycleLevel, LifecycleSubStatus];
        activity.push({ at: h.at.toISOString(), label: h.reason === 'application.submitted' ? `درخواست پذیرش «${program}» ارسال شد` : h.reason && DECISION_REASON_LABELS[h.reason] ? `${DECISION_REASON_LABELS[h.reason]} («${program}»)` : `وضعیت در «${program}»: ${enrollmentStateLabel(level, sub ?? 'active')}`, by: name(h.actorId) });
      }
    }
    for (const n of notes) activity.push({ at: n.createdAt, label: 'یادداشت داخلی کوچ ثبت شد', by: n.author?.fullName ?? null });
    for (const s of admission?.stages ?? []) {
      const e = s.evaluation;
      if (e?.status === 'submitted' && e.submittedAt) activity.push({ at: e.submittedAt, label: `ارزیابی «${s.label}» ثبت شد`, by: e.evaluator?.fullName ?? null });
    }
    for (const r of admission?.requests ?? []) {
      activity.push({ at: r.createdAt, label: 'درخواست مدرک یا اطلاعات تکمیلی فرستاده شد', by: r.requestedBy?.fullName ?? null });
      if (r.reply) activity.push({ at: r.reply.at, label: 'شرکت به درخواست تکمیلی پاسخ داد', by: r.reply.by?.fullName ?? null });
    }
    activity.sort((a, b) => b.at.localeCompare(a.at));

    const definition = form ? applicantForm(form.definition) : null;
    return {
      id: c.id,
      name: c.name,
      profile: this.company.profileOf(c),
      members: c.members.map((m) => ({ id: m.userId, fullName: name(m.userId) ?? '—', title: m.title, memberRole: m.memberRole as 'owner' | 'member', mobile: mobiles.get(m.userId) ?? '' })),
      enrollments,
      application: app
        ? {
            programTitle: titles.get(app.programId) ?? '—',
            submittedAt: app.submittedAt?.toISOString() ?? null,
            submittedBy: name(app.submittedById),
            form: form && definition ? { name: form.name, version: form.number, definition } : null,
            answers: (app.answers ?? {}) as Answers,
          }
        : null,
      documents,
      admission,
      notes,
      activity: activity.slice(0, 40),
    };
  }

  /** Authorized download of a company file for a coach of one of its programs (global files spec). Drafts are not readable. */
  async download(userId: string, companyId: string, fileId: string) {
    await this.visibleEnrollments(userId, companyId);
    const docs = await this.documents.documentsOf(companyId, { viewerId: userId, isOwner: false, canUpload: false, includeDraft: false });
    if (!docs.some((d) => d.id === fileId)) throw new NotFoundException('فایل پیدا نشد.');
    return this.files.open({ type: 'company', id: companyId }, fileId);
  }

  // ── Internal company notes ──────────────────────────────────────────────────
  private async companyNotes(userId: string, companyId: string): Promise<CompanyNote[]> {
    const rows = await this.prisma.client.companyNote.findMany({ where: { companyId, deletedAt: null }, orderBy: { createdAt: 'desc' }, take: 100 });
    const people = await this.users.basics(rows.map((r) => r.authorId));
    return rows.map((r) => ({
      id: r.id,
      body: r.body,
      author: people.get(r.authorId) ? { id: r.authorId, fullName: people.get(r.authorId)!.fullName } : null,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
      mine: r.authorId === userId,
    }));
  }

  async addCompanyNote(actor: Actor, companyId: string, body: string): Promise<CompanyNote[]> {
    await this.visibleEnrollments(actor.id, companyId);
    const n = await this.prisma.client.companyNote.create({ data: { companyId, authorId: actor.id, body } });
    await this.audit.record({ actorId: actor.id, action: 'company.note.created', entityType: 'company', entityId: companyId, ip: actor.ip, data: { noteId: n.id } });
    return this.companyNotes(actor.id, companyId);
  }

  async removeCompanyNote(actor: Actor, companyId: string, noteId: string): Promise<CompanyNote[]> {
    await this.visibleEnrollments(actor.id, companyId);
    const n = await this.prisma.client.companyNote.findFirst({ where: { id: noteId, companyId, deletedAt: null } });
    if (!n) throw new NotFoundException('یادداشت پیدا نشد.');
    if (n.authorId !== actor.id) throw new ForbiddenException('فقط نویسنده‌ی یادداشت می‌تواند آن را حذف کند.');
    await this.prisma.client.companyNote.update({ where: { id: n.id }, data: { deletedAt: new Date() } });
    await this.audit.record({ actorId: actor.id, action: 'company.note.deleted', entityType: 'company', entityId: companyId, ip: actor.ip, data: { noteId } });
    return this.companyNotes(actor.id, companyId);
  }

  // ── Personal quick notes ────────────────────────────────────────────────────
  async notes(userId: string): Promise<PersonalNote[]> {
    const rows = await this.prisma.client.personalNote.findMany({ where: { userId }, orderBy: { updatedAt: 'desc' }, take: 50 });
    return rows.map((r) => ({ id: r.id, body: r.body, createdAt: r.createdAt.toISOString(), updatedAt: r.updatedAt.toISOString() }));
  }

  async addNote(userId: string, body: string): Promise<PersonalNote[]> {
    await this.prisma.client.personalNote.create({ data: { userId, body } });
    return this.notes(userId);
  }

  async updateNote(userId: string, id: string, body: string): Promise<PersonalNote[]> {
    const n = await this.prisma.client.personalNote.updateMany({ where: { id, userId }, data: { body } });
    if (!n.count) throw new NotFoundException('یادداشت پیدا نشد.');
    return this.notes(userId);
  }

  async removeNote(userId: string, id: string): Promise<PersonalNote[]> {
    const n = await this.prisma.client.personalNote.deleteMany({ where: { id, userId } });
    if (!n.count) throw new NotFoundException('یادداشت پیدا نشد.');
    return this.notes(userId);
  }
}
