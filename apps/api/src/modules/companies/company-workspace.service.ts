import { RoadmapService } from '../acceleration/roadmap.service.js';
import { LearningService } from '../learning/learning.service.js';
import { ReportService } from '../acceleration/report.service.js';
import { TaskService } from '../acceleration/task.service.js';
import { reportOwners } from './report-helpers.js';
import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import {
  DECISION_REASON_LABELS,
  type CompanyPerformanceView,
  ADMISSION_STAGE_LABELS,
  companyProfileSchema,
  EMPTY_PROFILE,
  enrollmentStateLabel,
  MAX_TEAM_MEMBERS,
  PROFILE_CONTACT_FIELDS,
  profileCompletion,
  WORKSPACE_BASE_PATH,
  type CompanyDashboard,
  type CompanyProfile,
  type CompanyProfileView,
  type LifecycleLevel,
  type LifecycleSubStatus,
  type MemberRole,
  type TeamMember,
  type TeamView,
} from '@radar/contracts';
import { Prisma } from '@radar/db';
import { PrismaService } from '../../core/prisma.service.js';
import { AccessService } from '../access/access.service.js';
import { AdmissionService } from '../admission/admission.service.js';
import { ApplicationsService } from '../admission/applications.service.js';
import { DecisionsService } from '../admission/decisions.service.js';
import { EvaluationsService } from '../admission/evaluations.service.js';
import { AuditService } from '../audit/audit.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';
import { ProgramsService } from '../programs/programs.module.js';

type Actor = { id: string; ip: string | null };
const BASE = WORKSPACE_BASE_PATH.company;
const NOT_MEMBER = 'شما عضو شرکتی نیستید.';

/**
 * Company workspace › Dashboard and Company Profile & Team (Company spec §13.1, §13.2 A–B).
 * Everything is scoped to the signed-in user's own company (§17.7); the lifecycle and module states
 * come from the access module (the same engine as the navigation), never from page code.
 */
@Injectable()
export class CompanyWorkspaceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly users: UserDirectoryService,
    private readonly programs: ProgramsService,
    private readonly admission: AdmissionService,
    private readonly applications: ApplicationsService,
    private readonly audit: AuditService,
    private readonly evaluations: EvaluationsService,
    private readonly decisions: DecisionsService,
    private readonly roadmaps: RoadmapService,
    private readonly tasks: TaskService,
    private readonly reports: ReportService,
    private readonly learning: LearningService,
  ) {}

  /** The user's active membership, or 403. */
  async membership(userId: string) {
    const m = await this.prisma.client.companyMember.findFirst({
      where: { userId, inviteStatus: 'active' },
      orderBy: { createdAt: 'asc' },
      include: { company: true },
    });
    if (!m) throw new ForbiddenException(NOT_MEMBER);
    return m;
  }

  async profileState(userId: string) {
    const nav = await this.access.navigation(userId, 'company');
    return nav.items.find((i) => i.key === 'company.profile')?.state ?? 'hidden';
  }

  /** Stored profile, re-validated; anything that no longer matches the schema falls back to empty. */
  profileOf(c: { name: string; nationalId: string | null; sector: string | null; profile: unknown }): CompanyProfile {
    const stored = { ...EMPTY_PROFILE, ...(typeof c.profile === 'object' && c.profile ? (c.profile as object) : {}), name: c.name, nationalId: c.nationalId, sector: c.sector };
    const parsed = companyProfileSchema.safeParse(stored);
    return parsed.success ? parsed.data : { ...EMPTY_PROFILE, name: c.name, nationalId: null, sector: c.sector };
  }

  // ── Profile ─────────────────────────────────────────────────────────────────
  async profile(userId: string): Promise<CompanyProfileView> {
    const m = await this.membership(userId);
    const state = await this.profileState(userId);
    const profile = this.profileOf(m.company);
    const by = m.company.updatedById ? (await this.users.basics([m.company.updatedById])).get(m.company.updatedById) : null;
    return {
      id: m.company.id,
      profile,
      completion: profileCompletion(profile),
      edit: state === 'active' ? 'all' : state === 'limited' ? 'contact' : 'none',
      updatedAt: m.company.updatedAt.toISOString(),
      updatedBy: by ? { id: by.id, fullName: by.fullName } : null,
    };
  }

  async saveProfile(actor: Actor, input: { profile: CompanyProfile; expectedUpdatedAt: string }): Promise<CompanyProfileView> {
    const m = await this.membership(actor.id);
    const before = this.profileOf(m.company);
    const state = await this.profileState(actor.id);
    if (state !== 'active' && state !== 'limited') throw new ForbiddenException('در مرحله‌ی فعلی نمی‌توانید پروفایل را ویرایش کنید.');
    const next = input.profile;
    if (state === 'limited') {
      // Applicants and graduates keep the profile they applied with; only contact details change (P-31).
      const locked = (Object.keys(next) as (keyof CompanyProfile)[]).filter((k) => !(PROFILE_CONTACT_FIELDS as readonly string[]).includes(k) && JSON.stringify(next[k]) !== JSON.stringify(before[k]));
      if (locked.length) throw new ForbiddenException('در این مرحله فقط راه‌های تماس قابل تغییر است.');
    }
    if (next.representativeId) {
      const rep = await this.prisma.client.companyMember.findFirst({ where: { companyId: m.companyId, userId: next.representativeId, inviteStatus: 'active' }, select: { id: true } });
      if (!rep) throw new BadRequestException({ message: 'رابط شرکت باید یکی از اعضای تیم باشد.', fields: { representativeId: 'یکی از اعضای تیم را انتخاب کنید.' } });
    }
    const { name, nationalId, sector, ...rest } = next;
    let count: number;
    try {
      ({ count } = await this.prisma.client.company.updateMany({
        where: { id: m.companyId, updatedAt: new Date(input.expectedUpdatedAt) },
        data: { name, nationalId, sector, profile: rest as Prisma.InputJsonValue, updatedById: actor.id },
      }));
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new BadRequestException({ message: 'این شناسه‌ی ملی برای شرکت دیگری ثبت شده است.', fields: { nationalId: 'این شناسه‌ی ملی برای شرکت دیگری ثبت شده است. اگر مطمئنید، با پشتیبانی تماس بگیرید.' } });
      }
      throw e;
    }
    if (!count) throw new ConflictException({ message: 'پروفایل در این فاصله تغییر کرده است. صفحه را دوباره باز کنید.', code: 'stale' });
    const changed = (Object.keys(next) as (keyof CompanyProfile)[]).filter((k) => JSON.stringify(next[k]) !== JSON.stringify(before[k]));
    if (changed.length) {
      await this.audit.record({
        actorId: actor.id,
        action: 'company.profile_updated',
        entityType: 'company',
        entityId: m.companyId,
        ip: actor.ip,
        data: { fields: changed, before: Object.fromEntries(changed.map((k) => [k, before[k]])), after: Object.fromEntries(changed.map((k) => [k, next[k]])) },
      });
    }
    return this.profile(actor.id);
  }

  // ── Team ────────────────────────────────────────────────────────────────────
  async team(userId: string): Promise<TeamView> {
    const m = await this.membership(userId);
    const rows = await this.prisma.client.companyMember.findMany({ where: { companyId: m.companyId, inviteStatus: 'active' }, orderBy: [{ memberRole: 'asc' }, { createdAt: 'asc' }] });
    const ids = rows.map((r) => r.userId);
    const [people, seen] = await Promise.all([this.users.contacts(ids), this.users.signedIn(ids)]);
    const members: TeamMember[] = rows.map((r) => {
      const p = people.get(r.userId);
      return {
        id: r.id,
        userId: r.userId,
        fullName: p?.fullName ?? '—',
        mobile: p?.mobile ?? '',
        title: r.title,
        role: r.memberRole as MemberRole,
        isYou: r.userId === userId,
        pending: !seen.has(r.userId),
        addedAt: r.createdAt.toISOString(),
      };
    });
    return { members, canManage: m.memberRole === 'owner', max: MAX_TEAM_MEMBERS };
  }

  private async owner(actorId: string) {
    const m = await this.membership(actorId);
    if (m.memberRole !== 'owner') throw new ForbiddenException('فقط مالک حساب شرکت اعضای تیم را مدیریت می‌کند.');
    return m;
  }

  async addMember(actor: Actor, input: { fullName: string; mobile: string; title: string | null }): Promise<TeamView> {
    const m = await this.owner(actor.id);
    const count = await this.prisma.client.companyMember.count({ where: { companyId: m.companyId, inviteStatus: 'active' } });
    if (count >= MAX_TEAM_MEMBERS) throw new BadRequestException(`تیم حداکثر ${MAX_TEAM_MEMBERS.toLocaleString('fa-IR')} عضو دارد.`);
    const taken = (msg: string) => new BadRequestException({ message: msg, fields: { mobile: msg } });
    const added = await this.prisma.client.$transaction(async (tx) => {
      const user = await this.users.findOrCreate(tx, { mobile: input.mobile, fullName: input.fullName });
      if (!user.active) throw taken('این شماره غیرفعال است؛ با پشتیبانی تماس بگیرید.');
      const elsewhere = await tx.companyMember.findFirst({ where: { userId: user.id, inviteStatus: 'active' }, select: { companyId: true } });
      if (elsewhere) throw taken(elsewhere.companyId === m.companyId ? 'این شماره از قبل عضو تیم است.' : 'این شماره عضو شرکت دیگری است.');
      if (!user.created) {
        // Staff accounts are not company members (§17.6); keep the two apart.
        const roles = await tx.roleAssignment.findMany({ where: { userId: user.id }, select: { role: true } });
        if (roles.some((r) => r.role !== 'company_member')) throw taken('این شماره متعلق به یکی از کارکنان رادار است.');
      }
      const prior = await tx.companyMember.findUnique({ where: { companyId_userId: { companyId: m.companyId, userId: user.id } }, select: { id: true } });
      if (prior) await tx.companyMember.update({ where: { id: prior.id }, data: { inviteStatus: 'active', memberRole: 'member', title: input.title, addedById: actor.id } });
      else await tx.companyMember.create({ data: { companyId: m.companyId, userId: user.id, memberRole: 'member', title: input.title, addedById: actor.id } });
      const hasRole = await tx.roleAssignment.findFirst({ where: { userId: user.id, role: 'company_member' }, select: { id: true } });
      if (!hasRole) await this.access.grantRole(tx, user.id, 'company_member');
      return user;
    });
    await this.audit.record({ actorId: actor.id, action: 'company.member_added', entityType: 'company', entityId: m.companyId, ip: actor.ip, data: { userId: added.id, fullName: added.fullName, title: input.title, newAccount: added.created } });
    return this.team(actor.id);
  }

  private async member(companyId: string, id: string) {
    const target = await this.prisma.client.companyMember.findFirst({ where: { id, companyId, inviteStatus: 'active' } });
    if (!target) throw new NotFoundException('این عضو پیدا نشد.');
    return target;
  }

  async updateMember(actor: Actor, id: string, input: { title: string | null }): Promise<TeamView> {
    const m = await this.owner(actor.id);
    const target = await this.member(m.companyId, id);
    if (target.title !== input.title) {
      await this.prisma.client.companyMember.update({ where: { id }, data: { title: input.title } });
      await this.audit.record({ actorId: actor.id, action: 'company.member_updated', entityType: 'company', entityId: m.companyId, ip: actor.ip, data: { userId: target.userId, before: { title: target.title }, after: { title: input.title } } });
    }
    return this.team(actor.id);
  }

  /** Removal keeps the row (status removed) so who was on the team stays traceable. The owner cannot be removed. */
  async removeMember(actor: Actor, id: string): Promise<TeamView> {
    const m = await this.owner(actor.id);
    const target = await this.member(m.companyId, id);
    if (target.memberRole === 'owner') throw new BadRequestException('مالک حساب را نمی‌توان از تیم برداشت.');
    await this.prisma.client.$transaction(async (tx) => {
      await tx.companyMember.update({ where: { id }, data: { inviteStatus: 'removed' } });
      const profile = await tx.company.findUniqueOrThrow({ where: { id: m.companyId }, select: { profile: true } });
      const p = (profile.profile ?? {}) as Record<string, unknown>;
      if (p.representativeId === target.userId) await tx.company.update({ where: { id: m.companyId }, data: { profile: { ...p, representativeId: null } as Prisma.InputJsonValue } });
    });
    await this.audit.record({ actorId: actor.id, action: 'company.member_removed', entityType: 'company', entityId: m.companyId, ip: actor.ip, data: { userId: target.userId, title: target.title } });
    return this.team(actor.id);
  }

  // ── Dashboard ───────────────────────────────────────────────────────────────
  async dashboard(userId: string): Promise<CompanyDashboard> {
    const m = await this.membership(userId);
    const { user, ctx, enrollment } = await this.access.context(userId, 'company');
    const position = ctx.lifecycle ?? 'registered';
    const profile = this.profileOf(m.company);
    const completion = profileCompletion(profile);
    const teamCount = await this.prisma.client.companyMember.count({ where: { companyId: m.companyId, inviteStatus: 'active' } });

    const [program, stages, row, open, apps] = await Promise.all([
      enrollment ? this.programs.brief(enrollment.programId) : null,
      enrollment ? this.admission.enabledStages(enrollment.programId) : [],
      enrollment ? this.prisma.client.enrollment.findUnique({ where: { id: enrollment.enrollmentId }, include: { history: { orderBy: { at: 'desc' }, take: 8 }, coaches: { where: { untilAt: null } } } }) : null,
      position === 'registered' ? this.programs.publicPrograms('current') : [],
      this.applications.forCompany(m.companyId),
    ]);
    // Where the company is in admission: from the submitted application of its current program (names only, P-38).
    const sent = enrollment ? apps.find((a) => a.status === 'submitted' && a.programId === enrollment.programId) : undefined;
    // The announced decision: of the current program, or (back at level 1 after a rejection) of the latest application.
    const latest = apps.filter((a) => a.status === 'submitted').sort((a, b) => (b.submittedAt?.getTime() ?? 0) - (a.submittedAt?.getTime() ?? 0))[0];
    const decidedApp = sent ?? (position === 'registered' ? latest : undefined);
    const [stageStates, openRequests, decisionRow] = await Promise.all([
      sent && position === 'applicant' ? this.evaluations.companyStages(sent) : null,
      sent && position === 'applicant' ? this.evaluations.openRequestCounts([sent.id]).then((c) => c.get(sent.id) ?? 0) : 0,
      decidedApp ? this.decisions.decisionOf(decidedApp.id) : null,
    ]);
    const decision = decisionRow && decidedApp && (decidedApp === sent || decisionRow.outcome === 'rejected') ? await this.decisions.companyView(decisionRow, (await this.programs.titles([decidedApp.programId])).get(decidedApp.programId) ?? '—') : null;
    const draft = position === 'registered' ? apps.find((a) => a.status === 'draft') : undefined;
    const draftTitle = draft ? (await this.programs.titles([draft.programId])).get(draft.programId) : null;
    const coachIds = row?.coaches.map((c) => c.coachUserId) ?? [];
    const coaches = [...(await this.users.basics(coachIds)).values()].filter((c) => c.active).map((c) => ({ id: c.id, fullName: c.fullName }));

    const roadmapView = enrollment && position === 'participant' ? await this.roadmaps.ensure({ enrollmentId: enrollment.enrollmentId, companyId: m.companyId, programId: enrollment.programId, programTitle: enrollment.programTitle }, true) : null;
    const taskSummary = enrollment && position === 'participant' ? (await this.tasks.summaries([enrollment.enrollmentId])).get(enrollment.enrollmentId) : undefined;
    const reportSummary =
      enrollment && position === 'participant' && row
        ? (await this.reports.summaries(await reportOwners(this.prisma, [{ id: row.id, companyId: m.companyId, programId: enrollment.programId, createdAt: row.createdAt }]))).get(row.id)
        : undefined;
    const learningSummary =
      enrollment && (position === 'participant' || position === 'graduated')
        ? await this.learning.summary({ enrollmentId: enrollment.enrollmentId, programId: enrollment.programId, programTitle: enrollment.programTitle ?? null, state: position === 'participant' ? 'active' : 'archived' })
        : null;
    const profileDone = completion.percent === 100;
    const steps: CompanyDashboard['steps'] = [];
    if (position === 'registered') {
      steps.push(
        { key: 'profile', done: profileDone, title: 'پروفایل شرکت را کامل کنید', text: profileDone ? 'پروفایل کامل است.' : `${completion.percent.toLocaleString('fa-IR')}٪ تکمیل شده؛ کارشناسان پذیرش پیش از هر چیز این اطلاعات را می‌بینند.`, cta: profileDone ? null : { label: 'تکمیل پروفایل', href: `${BASE}/company` } },
        { key: 'team', done: teamCount > 1, title: 'اعضای تیم را معرفی کنید', text: teamCount > 1 ? `${teamCount.toLocaleString('fa-IR')} نفر در تیم هستند.` : 'اختیاری؛ هر عضو با شماره‌ی موبایل خودش وارد فضای کاری می‌شود.', cta: teamCount > 1 ? null : { label: 'افزودن عضو', href: `${BASE}/company/team` } },
        draft
          ? { key: 'apply', done: false, title: 'درخواست را کامل و ارسال کنید', text: `پیش‌نویس درخواست «${draftTitle ?? 'برنامه'}» ذخیره شده است؛ از همان‌جا که مانده‌اید ادامه دهید.`, cta: { label: 'ادامه‌ی درخواست', href: `${BASE}/company/application` } }
          : { key: 'apply', done: false, title: 'برنامه را انتخاب کنید و درخواست بدهید', text: open.some((p) => p.applicationOpen) ? 'درخواست با فرم پذیرش همان برنامه فرستاده می‌شود.' : 'الان برنامه‌ای در حال ثبت‌نام نیست؛ زمان ثبت‌نام بعدی در صفحه‌ی برنامه‌ها اعلام می‌شود.', cta: { label: 'فرم درخواست پذیرش', href: `${BASE}/company/application` } },
      );
    } else if (position === 'applicant' && decision?.outcome === 'conditional') {
      const open = decision.conditions.filter((c) => c.status !== 'met').length;
      steps.push(
        { key: 'decision', done: true, title: 'درخواست شما به‌صورت مشروط پذیرفته شد', text: 'نتیجه‌ی پذیرش اعلام شد؛ پیام کامل را در صفحه‌ی درخواست ببینید.', cta: null },
        { key: 'conditions', done: false, title: 'شرط‌های پذیرش را انجام دهید', text: `${open.toLocaleString('fa-IR')} شرط باقی مانده است. پس از تأیید کوچ، ورود شما به برنامه کامل می‌شود.`, cta: { label: 'دیدن شرط‌ها', href: `${BASE}/company/application#decision` } },
      );
    } else if (position === 'applicant') {
      steps.push(
        { key: 'submitted', done: true, title: 'درخواست شما ارسال شد', text: 'مراحل پذیرش این برنامه به ترتیب انجام می‌شود و نتیجه‌ی هر مرحله به شما اعلام می‌شود.', cta: null },
        ...(openRequests
          ? [{ key: 'requests', done: false, title: 'به درخواست تکمیلی پاسخ دهید', text: `کارشناسان پذیرش ${openRequests.toLocaleString('fa-IR')} درخواست مدرک یا اطلاعات تکمیلی فرستاده‌اند.`, cta: { label: 'دیدن و پاسخ دادن', href: `${BASE}/company/application#requests` } }]
          : []),
        { key: 'follow', done: false, title: 'درخواست را پیگیری کنید', text: 'زمان مصاحبه‌ها و درخواست‌های مدرک تکمیلی همین‌جا و در اعلان‌ها می‌آید.', cta: { label: 'پیگیری وضعیت درخواست', href: `${BASE}/company/application` } },
      );
    }

    const history = (row?.history ?? []).map((h) => {
      const [level, sub] = h.toState.split(':') as [LifecycleLevel, LifecycleSubStatus];
      return { at: h.at.toISOString(), label: (h.reason && DECISION_REASON_LABELS[h.reason]) || enrollmentStateLabel(level, sub ?? 'active') };
    });

    return {
      company: { id: m.company.id, name: m.company.name },
      position,
      you: { fullName: user.fullName, role: m.memberRole as MemberRole },
      completion,
      teamCount,
      program: program ? { id: program.id, title: program.title, slug: program.path, startsOn: program.startsOn, endsOn: program.endsOn, applyUntil: program.applyUntil } : null,
      stages:
        stageStates ??
        stages.map((k, i) => ({ kind: k, label: ADMISSION_STAGE_LABELS[k].label, state: position === 'participant' || position === 'graduated' ? ('done' as const) : i === 0 ? ('current' as const) : ('upcoming' as const) })),
      openRequests,
      decision,
      roadmap: roadmapView ? { currentPhase: roadmapView.phases.find((x) => x.state === 'current')?.title ?? null, phases: roadmapView.phases.length, progress: roadmapView.progress } : null,
      tasks: taskSummary ? { open: taskSummary.counts.open, revision: taskSummary.counts.revision, submitted: taskSummary.counts.submitted, overdue: taskSummary.counts.overdue, next: taskSummary.next } : null,
      learning: learningSummary,
      reports: reportSummary ? { owed: reportSummary.counts.due + reportSummary.counts.draft + reportSummary.counts.revision, overdue: reportSummary.counts.overdue, next: reportSummary.next } : null,
      coaches,
      openPrograms: open.filter((p) => p.applicationOpen).map((p) => ({ id: p.id, title: p.title, slug: p.path, applyUntil: p.applyUntil })),
      history,
      graduatedAt: row?.graduatedAt?.toISOString() ?? null,
      steps,
    };
  }

  /**
   * «عملکرد و سوابق» (Company §13.6, P-53): progress from the program's own data, results the company may see
   * (announced admission decision, graduation summary) and the recorded path. Never internal scores or notes.
   */
  async performance(userId: string): Promise<CompanyPerformanceView> {
    const m = await this.membership(userId);
    const { ctx, enrollment } = await this.access.context(userId, 'company');
    const position = ctx.lifecycle ?? 'registered';
    const accepted = !!enrollment && (position === 'participant' || position === 'graduated');
    const row = accepted ? await this.prisma.client.enrollment.findUnique({ where: { id: enrollment.enrollmentId }, include: { history: { orderBy: { at: 'desc' } }, graduation: true } }) : null;
    if (!enrollment || !row) {
      return { position, company: { id: m.companyId, name: m.company.name }, program: null, since: null, graduatedAt: null, roadmap: null, tasks: null, reports: null, learning: null, decision: null, graduation: null, history: [] };
    }
    const owner = { enrollmentId: row.id, companyId: m.companyId, programId: enrollment.programId, programTitle: enrollment.programTitle };
    const apps = await this.applications.forCompany(m.companyId);
    const app = apps.find((a) => a.status === 'submitted' && a.programId === enrollment.programId);
    const [roadmap, tasks, reports, learning, decisionRow] = await Promise.all([
      this.roadmaps.ensure(owner, position === 'participant'),
      this.tasks.summaries([row.id]).then((x) => x.get(row.id)?.counts ?? null),
      reportOwners(this.prisma, [{ id: row.id, companyId: m.companyId, programId: enrollment.programId, createdAt: row.createdAt }]).then((o) => this.reports.summaries(o)).then((x) => x.get(row.id)?.counts ?? null),
      this.learning.summary({ enrollmentId: row.id, programId: enrollment.programId, programTitle: enrollment.programTitle ?? null, state: position === 'participant' ? 'active' : 'archived' }),
      app ? this.decisions.decisionOf(app.id) : null,
    ]);
    const decision = decisionRow ? await this.decisions.companyView(decisionRow, enrollment.programTitle ?? '—') : null;
    const joined = [...row.history].reverse().find((h) => h.toState === 'accepted:active');
    return {
      position,
      company: { id: m.companyId, name: m.company.name },
      program: { id: enrollment.programId, title: enrollment.programTitle ?? '—' },
      since: joined?.at.toISOString() ?? null,
      graduatedAt: row.graduatedAt?.toISOString() ?? null,
      roadmap: roadmap
        ? {
            progress: roadmap.progress,
            phases: roadmap.phases.map((p) => ({
              title: p.title,
              state: p.state,
              startsOn: p.startsOn,
              endsOn: p.endsOn,
              objectives: { done: p.objectives.filter((o) => o.achievedAt).length, total: p.objectives.length },
              milestones: { done: p.milestones.filter((x) => x.achievedAt).length, total: p.milestones.length },
            })),
          }
        : null,
      tasks,
      reports,
      learning,
      decision,
      // The company reads the summary, never the internal note or who wrote it.
      graduation: row.graduation ? { summary: row.graduation.summary, at: row.graduation.at.toISOString() } : null,
      history: row.history.map((h) => {
        const [level, sub] = h.toState.split(':') as [LifecycleLevel, LifecycleSubStatus];
        return { at: h.at.toISOString(), label: (h.reason && DECISION_REASON_LABELS[h.reason]) || enrollmentStateLabel(level, sub ?? 'active') };
      }),
    };
  }
}
