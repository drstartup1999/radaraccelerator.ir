import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import {
  EXPORT_STATUS_LABELS,
  REPORT_STATUS_LABELS,
  tehranYmd,
  type CompanyMentorshipView,
  type ExportStatus,
  type MentorCard,
  type MentorCompanyContext,
  type MentorProfileInput,
  type MentorProfileView,
  type MentorshipReportInput,
  type MentorshipReportView,
  type MentorshipRequestRow,
  type MentorshipRequestView,
  type MentorshipSource,
  type MentorshipStatus,
  type MentorshipSummary,
} from '@radar/contracts';
import type { Prisma } from '@radar/db';
import type { z } from 'zod';
import type { mentorshipSessionSchema } from '@radar/contracts';
import { PrismaService } from '../../core/prisma.service.js';
import { AccessService } from '../access/access.service.js';
import { ReportService } from '../acceleration/report.service.js';
import { AuditService } from '../audit/audit.service.js';
import { CalendarService, type CalendarScope } from '../calendar/calendar.service.js';
import { CompaniesService } from '../companies/companies.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';
import { ProgramsService } from '../programs/programs.module.js';

export type Actor = { id: string; ip: string | null };
type SessionInput = z.output<typeof mentorshipSessionSchema>;
type Row = Prisma.MentorshipRequestGetPayload<{ include: { reports: true } }>;

/**
 * Who is looking (P-49). Visibility is decided here, in the backend, never by the page:
 * - company: its own requests; `write` while «ارتباطات و منتورینگ» is active (participant).
 * - mentor: requests addressed to them, in any program.
 * - coach: requests of their programs; recommends, approves or rejects, and schedules sessions.
 */
export type MentorshipViewer =
  | { kind: 'company'; userId: string; companyId: string; programIds: string[]; write: boolean }
  | { kind: 'mentor'; userId: string; programIds: string[] }
  | { kind: 'coach'; userId: string; programIds: string[] };

const SOURCE = 'mentorship';
const NOT_FOUND = 'این درخواست منتورینگ پیدا نشد یا به آن دسترسی ندارید.';
const uniq = <T>(xs: Iterable<T>) => [...new Set(xs)];

/** Public service of the mentorship module (Mentor §3.2–3.4, Company §13.5 C–F, Coach §3.5 B). */
@Injectable()
export class MentorshipService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly programs: ProgramsService,
    private readonly companies: CompaniesService,
    private readonly users: UserDirectoryService,
    private readonly calendar: CalendarService,
    private readonly reports: ReportService,
    private readonly audit: AuditService,
  ) {}

  // ─── Viewers ───────────────────────────────────────────────────────────────

  async companyViewer(userId: string): Promise<Extract<MentorshipViewer, { kind: 'company' }>> {
    const [{ enrollment }, nav, companies] = await Promise.all([this.access.context(userId, 'company'), this.access.navigation(userId, 'company'), this.companies.membershipsFor([userId])]);
    const company = companies.get(userId);
    if (!company) throw new ForbiddenException('شما عضو هیچ شرکتی نیستید.');
    const state = nav.items.find((i) => i.key === 'company.communication')?.state;
    return { kind: 'company', userId, companyId: company.id, programIds: enrollment ? [enrollment.programId] : [], write: state === 'active' };
  }

  async mentorViewer(userId: string): Promise<MentorshipViewer> {
    return { kind: 'mentor', userId, programIds: (await this.programs.staffPrograms(userId, 'mentor')).map((p) => p.id) };
  }

  async coachViewer(userId: string): Promise<MentorshipViewer> {
    return { kind: 'coach', userId, programIds: (await this.programs.staffPrograms(userId, 'coach')).map((p) => p.id) };
  }

  private visible(v: MentorshipViewer): Prisma.MentorshipRequestWhereInput {
    if (v.kind === 'company') return { companyId: v.companyId };
    if (v.kind === 'mentor') return { mentorId: v.userId };
    return { programId: { in: v.programIds } };
  }

  private calendarScope(v: MentorshipViewer): CalendarScope {
    if (v.kind === 'company') return { kind: 'member', userId: v.userId, companyIds: [v.companyId], programIds: v.programIds, write: false };
    if (v.kind === 'coach') return { kind: 'coach', userId: v.userId, programIds: v.programIds };
    return { kind: 'staff', userId: v.userId, programIds: v.programIds };
  }

  // ─── Mentor profiles and directory ────────────────────────────────────────

  private static profileView(p: Prisma.MentorProfileGetPayload<object> | null | undefined): MentorProfileView | null {
    if (!p) return null;
    return { headline: p.headline, bio: p.bio, expertise: p.expertise, background: p.background, experienceYears: p.experienceYears, languages: p.languages, available: p.available, updatedAt: p.updatedAt.toISOString() };
  }

  async profile(userId: string): Promise<MentorProfileView | null> {
    return MentorshipService.profileView(await this.prisma.client.mentorProfile.findUnique({ where: { userId } }));
  }

  async saveProfile(actor: Actor, input: MentorProfileInput): Promise<MentorProfileView> {
    const before = await this.prisma.client.mentorProfile.findUnique({ where: { userId: actor.id } });
    const data = { headline: input.headline, bio: input.bio, expertise: input.expertise, background: input.background, experienceYears: input.experienceYears, languages: input.languages, available: input.available };
    const saved = await this.prisma.client.mentorProfile.upsert({ where: { userId: actor.id }, create: { userId: actor.id, ...data }, update: data });
    await this.audit.record({ actorId: actor.id, action: 'mentor_profile.updated', entityType: 'mentor_profile', entityId: actor.id, ip: actor.ip, data: { before: before ? { headline: before.headline, expertise: before.expertise, available: before.available } : null, after: { headline: data.headline, expertise: data.expertise, available: data.available } } });
    return MentorshipService.profileView(saved)!;
  }

  /** Mentors staffed in these programs, with their profiles and how many active mentorships they hold there. */
  async directory(programIds: string[], opts: { availableOnly?: boolean; keep?: string[] } = {}): Promise<MentorCard[]> {
    const staff = (await this.programs.staffOf(programIds)).filter((s) => s.role === 'mentor');
    const ids = uniq(staff.map((s) => s.userId));
    if (!ids.length) return [];
    const [basics, profiles, active] = await Promise.all([
      this.users.basics(ids),
      this.prisma.client.mentorProfile.findMany({ where: { userId: { in: ids } } }),
      this.prisma.client.mentorshipRequest.groupBy({ by: ['mentorId'], where: { mentorId: { in: ids }, programId: { in: programIds }, status: 'approved' }, _count: true }),
    ]);
    const byId = new Map(profiles.map((p) => [p.userId, p]));
    const counts = new Map(active.map((a) => [a.mentorId!, a._count]));
    return ids
      .filter((id) => basics.get(id)?.active)
      .filter((id) => !opts.availableOnly || byId.get(id)?.available !== false || opts.keep?.includes(id))
      .map((id) => ({ id, name: basics.get(id)!.fullName, profile: MentorshipService.profileView(byId.get(id)), active: counts.get(id) ?? 0 }))
      .sort((a, b) => Number(!!b.profile) - Number(!!a.profile) || a.name.localeCompare(b.name, 'fa'));
  }

  // ─── Lists ────────────────────────────────────────────────────────────────

  private async rows(v: MentorshipViewer, where: Prisma.MentorshipRequestWhereInput = {}): Promise<MentorshipRequestRow[]> {
    const list = await this.prisma.client.mentorshipRequest.findMany({ where: { AND: [this.visible(v), where] }, include: { reports: true }, orderBy: { createdAt: 'desc' }, take: 300 });
    return this.toRows(list);
  }

  private async toRows(list: Row[]): Promise<MentorshipRequestRow[]> {
    if (!list.length) return [];
    const events = await this.prisma.client.calendarEvent.findMany({
      where: { AND: [{ source: { path: ['module'], equals: SOURCE } }, { status: { not: 'cancelled' } }] },
      select: { source: true, startsAt: true, status: true },
    });
    const sessions = new Map<string, { count: number; next: Date | null }>();
    const now = new Date();
    for (const e of events) {
      const id = (e.source as { id?: string } | null)?.id;
      if (!id) continue;
      const s = sessions.get(id) ?? { count: 0, next: null };
      s.count += 1;
      if (e.status === 'scheduled' && e.startsAt > now && (!s.next || e.startsAt < s.next)) s.next = e.startsAt;
      sessions.set(id, s);
    }
    const [companies, programs, users] = await Promise.all([
      this.companies.names(list.map((r) => r.companyId)),
      this.programs.titles(uniq(list.map((r) => r.programId))),
      this.users.basics(list.map((r) => r.mentorId).filter((x): x is string => !!x)),
    ]);
    return list.map((r) => ({
      id: r.id,
      company: { id: r.companyId, name: companies.get(r.companyId) ?? '—' },
      program: { id: r.programId, name: programs.get(r.programId) ?? '—' },
      mentor: r.mentorId ? { id: r.mentorId, name: users.get(r.mentorId)?.fullName ?? '—' } : null,
      topic: r.topic,
      status: r.status as MentorshipStatus,
      source: r.source as MentorshipSource,
      createdAt: r.createdAt.toISOString(),
      decidedAt: r.decidedAt?.toISOString() ?? null,
      sessions: sessions.get(r.id)?.count ?? 0,
      nextSession: sessions.get(r.id)?.next?.toISOString() ?? null,
    }));
  }

  async list(v: MentorshipViewer, status?: MentorshipStatus): Promise<MentorshipRequestRow[]> {
    return this.rows(v, status ? { status } : {});
  }

  async companyView(userId: string): Promise<CompanyMentorshipView> {
    const v = await this.companyViewer(userId);
    const requests = await this.rows(v);
    // Applicants see their requests' history only; the full mentor directory is for participants (Company §13.5, Level 2).
    const mentors = v.write ? await this.directory(v.programIds, { availableOnly: true, keep: requests.map((r) => r.mentor?.id ?? '') }) : [];
    return { canRequest: v.write && v.programIds.length > 0, mentors, requests };
  }

  async summary(mentorId: string): Promise<MentorshipSummary> {
    const [pending, active, reports, approved] = await Promise.all([
      this.prisma.client.mentorshipRequest.count({ where: { mentorId, status: 'pending' } }),
      this.prisma.client.mentorshipRequest.count({ where: { mentorId, status: 'approved' } }),
      this.prisma.client.mentorshipReport.findMany({ where: { request: { mentorId } }, select: { eventId: true, followUp: true, followUpDone: true } }),
      this.prisma.client.mentorshipRequest.findMany({ where: { mentorId, status: 'approved' }, select: { id: true } }),
    ]);
    const held = approved.length
      ? await this.prisma.client.calendarEvent.findMany({
          where: { AND: [{ source: { path: ['module'], equals: SOURCE } }, { status: { not: 'cancelled' } }, { startsAt: { lte: new Date() } }] },
          select: { id: true, source: true },
        })
      : [];
    const mine = new Set(approved.map((a) => a.id));
    const reported = new Set(reports.map((r) => r.eventId));
    return {
      pending,
      active,
      openFollowUps: reports.filter((r) => r.followUp && !r.followUpDone).length,
      unreported: held.filter((e) => mine.has((e.source as { id?: string }).id ?? '') && !reported.has(e.id)).length,
    };
  }

  // ─── One request ──────────────────────────────────────────────────────────

  private async load(v: MentorshipViewer, id: string): Promise<Row> {
    const r = await this.prisma.client.mentorshipRequest.findFirst({ where: { AND: [this.visible(v), { id }] }, include: { reports: true } });
    if (!r) throw new NotFoundException(NOT_FOUND);
    return r;
  }

  private canDecide(v: MentorshipViewer, r: Row) {
    if (r.status !== 'pending') return false;
    if (v.kind === 'coach') return true;
    return v.kind === 'mentor' && r.mentorId === v.userId;
  }

  async detail(v: MentorshipViewer, id: string): Promise<MentorshipRequestView> {
    const r = await this.load(v, id);
    const [row] = await this.toRows([r]);
    const people = await this.users.basics([r.requestedById, r.recommendedById, r.decidedById, ...r.reports.map((x) => x.authorId)].filter((x): x is string => !!x));
    const name = (u: string | null) => (u ? { id: u, name: people.get(u)?.fullName ?? '—' } : null);
    const decidedRole = r.decidedById ? (r.decidedById === r.mentorId ? 'منتور' : 'کوچ') : '';
    const participation = await this.companies.participation(r.companyId, [r.programId]);
    const graduated = participation?.graduated ?? true;
    const events = await this.calendar.bySource(this.calendarScope(v), { module: SOURCE, id: r.id });
    const reportOf = new Map(r.reports.map((x) => [x.eventId, x]));
    const report = (x: (typeof r.reports)[number] | undefined): MentorshipReportView | null =>
      x
        ? { id: x.id, eventId: x.eventId, issues: x.issues, recommendations: x.recommendations, opportunities: x.opportunities, risks: x.risks, nextSteps: x.nextSteps, followUp: x.followUp, followUpDone: x.followUpDone, author: name(x.authorId)!, createdAt: x.createdAt.toISOString(), updatedAt: x.updatedAt.toISOString(), version: x.version }
        : null;
    const mentorProfile = r.mentorId && v.kind !== 'mentor' ? await this.profile(r.mentorId) : null;
    return {
      ...row!,
      need: r.need,
      requestedBy: name(r.requestedById)!,
      recommendedBy: name(r.recommendedById),
      recommendNote: r.recommendNote,
      decidedBy: r.decidedById ? { ...name(r.decidedById)!, role: decidedRole } : null,
      rejectReason: r.rejectReason,
      sessionsList: events.map((e) => ({ event: e, report: report(reportOf.get(e.id)) })),
      version: r.version,
      canDecide: this.canDecide(v, r),
      canRecommend: v.kind === 'coach' && r.status === 'pending' && !r.mentorId,
      canSchedule: r.status === 'approved' && !graduated && (v.kind === 'coach' || (v.kind === 'mentor' && r.mentorId === v.userId)),
      canReport: r.status === 'approved' && v.kind === 'mentor' && r.mentorId === v.userId,
      mentorProfile,
    };
  }

  /** A mentor's view of a request: the company's needs and coaching history (Mentor §3.2), unless it was rejected. */
  async mentorCompany(v: MentorshipViewer, id: string): Promise<MentorshipRequestView & { context: MentorCompanyContext | null }> {
    const view = await this.detail(v, id);
    if (view.status === 'rejected') return { ...view, context: null };
    const r = await this.load(v, id);
    const [brief, participation] = await Promise.all([this.companies.briefing(r.companyId), this.companies.participation(r.companyId, [r.programId])]);
    const team = brief ? await this.users.basics(brief.team.map((t) => t.userId)) : new Map();
    const reportList = participation
      ? (await this.reports.list({ enrollmentId: participation.enrollmentId, companyId: r.companyId, programId: r.programId, since: tehranYmd(participation.since) })).reports
      : [];
    return {
      ...view,
      context: {
        sector: brief?.sector ?? null,
        city: brief?.city ?? null,
        products: brief?.products ?? null,
        exportStatus: brief?.exportStatus ? (EXPORT_STATUS_LABELS[brief.exportStatus as ExportStatus] ?? null) : null,
        team: (brief?.team ?? []).map((t) => ({ name: team.get(t.userId)?.fullName ?? '—', title: t.title })),
        reports: reportList.map((x) => ({ title: x.activityTitle, period: x.period, periods: x.periods, dueOn: x.dueOn, status: REPORT_STATUS_LABELS[x.status] })),
      },
    };
  }

  // ─── Writing ──────────────────────────────────────────────────────────────

  /** A participant company asks for a mentor of its program, or (no mentor) asks the coaches to recommend one. */
  async request(actor: Actor, input: { mentorId: string | null; topic: string; need: string }): Promise<MentorshipRequestView> {
    const v = await this.companyViewer(actor.id);
    if (!v.write) throw new ForbiddenException('درخواست منتورینگ برای شرکت‌های در حال اجرای برنامه است.');
    const p = await this.companies.participation(v.companyId, v.programIds);
    if (!p || p.graduated) throw new ForbiddenException('درخواست منتورینگ برای شرکت‌های در حال اجرای برنامه است.');
    if (input.mentorId) {
      const mentors = await this.directory([p.programId], { availableOnly: true });
      if (!mentors.some((m) => m.id === input.mentorId)) throw new BadRequestException({ message: 'این منتور در برنامه‌ی شما در دسترس نیست.', code: 'invalid', fields: { mentorId: 'منتور را از فهرست انتخاب کنید.' } });
      const open = await this.prisma.client.mentorshipRequest.findFirst({ where: { companyId: v.companyId, mentorId: input.mentorId, status: 'pending' } });
      if (open) throw new BadRequestException({ message: 'از این منتور درخواست بررسی‌نشده‌ای دارید.', code: 'duplicate' });
    }
    const r = await this.prisma.client.mentorshipRequest.create({
      data: { enrollmentId: p.enrollmentId, companyId: v.companyId, programId: p.programId, mentorId: input.mentorId, topic: input.topic, need: input.need, source: 'company', requestedById: actor.id },
    });
    await this.audit.record({ actorId: actor.id, action: 'mentorship.requested', entityType: 'mentorship_request', entityId: r.id, ip: actor.ip, data: { mentorId: input.mentorId, topic: input.topic } });
    return this.detail(v, r.id);
  }

  /** A coach recommends a mentor: on a company's open request for a recommendation, or as a new request for a company. */
  async recommend(actor: Actor, input: { requestId?: string; companyId?: string; mentorId: string; topic?: string; need?: string; note: string; version?: number }): Promise<MentorshipRequestView> {
    const v = await this.coachViewer(actor.id);
    if (input.requestId) {
      const r = await this.load(v, input.requestId);
      if (r.status !== 'pending' || r.mentorId) throw new BadRequestException({ message: 'این درخواست منتظر پیشنهاد منتور نیست.', code: 'closed' });
      await this.mentorIn(r.programId, input.mentorId);
      const n = await this.prisma.client.mentorshipRequest.updateMany({ where: { id: r.id, version: input.version ?? r.version }, data: { mentorId: input.mentorId, recommendedById: actor.id, recommendNote: input.note, version: { increment: 1 } } });
      if (!n.count) throw this.stale();
      await this.audit.record({ actorId: actor.id, action: 'mentorship.recommended', entityType: 'mentorship_request', entityId: r.id, ip: actor.ip, data: { mentorId: input.mentorId } });
      return this.detail(v, r.id);
    }
    if (!input.companyId || !input.topic || !input.need) throw new BadRequestException({ message: 'شرکت، موضوع و شرح نیاز را بنویسید.', code: 'invalid', fields: { ...(input.companyId ? {} : { companyId: 'شرکت را انتخاب کنید.' }), ...(input.topic ? {} : { topic: 'موضوع لازم است.' }), ...(input.need ? {} : { need: 'شرح نیاز لازم است.' }) } });
    const p = await this.companies.participation(input.companyId, v.programIds);
    if (!p || p.graduated) throw new BadRequestException({ message: 'این شرکت در برنامه‌های شما در حال اجرای برنامه نیست.', code: 'invalid', fields: { companyId: 'شرکت را از فهرست انتخاب کنید.' } });
    await this.mentorIn(p.programId, input.mentorId);
    const r = await this.prisma.client.mentorshipRequest.create({
      data: { enrollmentId: p.enrollmentId, companyId: input.companyId, programId: p.programId, mentorId: input.mentorId, topic: input.topic, need: input.need, source: 'coach', requestedById: actor.id, recommendedById: actor.id, recommendNote: input.note },
    });
    await this.audit.record({ actorId: actor.id, action: 'mentorship.recommended', entityType: 'mentorship_request', entityId: r.id, ip: actor.ip, data: { mentorId: input.mentorId, companyId: input.companyId, topic: input.topic } });
    return this.detail(v, r.id);
  }

  private async mentorIn(programId: string, mentorId: string) {
    const mentors = await this.directory([programId]);
    if (!mentors.some((m) => m.id === mentorId)) throw new BadRequestException({ message: 'این منتور در کادر برنامه نیست.', code: 'invalid', fields: { mentorId: 'منتور را از فهرست انتخاب کنید.' } });
  }

  /** Mentor or coach approves or rejects; a rejection carries a short reason the company sees (Mentor §3.3, §5). */
  async decide(v: MentorshipViewer, actor: Actor, id: string, input: { decision: 'approve' | 'reject'; reason: string; version: number }): Promise<MentorshipRequestView> {
    const r = await this.load(v, id);
    if (!this.canDecide(v, r)) throw r.status === 'pending' ? new ForbiddenException('فقط منتور همین درخواست یا کوچ برنامه آن را بررسی می‌کند.') : new BadRequestException({ message: 'این درخواست قبلاً بررسی شده است.', code: 'closed' });
    if (input.decision === 'approve' && !r.mentorId) throw new BadRequestException({ message: 'اول منتوری پیشنهاد دهید؛ درخواست بدون منتور تأیید نمی‌شود.', code: 'no_mentor' });
    const status: MentorshipStatus = input.decision === 'approve' ? 'approved' : 'rejected';
    const n = await this.prisma.client.mentorshipRequest.updateMany({
      where: { id, version: input.version, status: 'pending' },
      data: { status, decidedById: actor.id, decidedAt: new Date(), rejectReason: status === 'rejected' ? input.reason : null, version: { increment: 1 } },
    });
    if (!n.count) throw this.stale();
    await this.audit.record({ actorId: actor.id, action: `mentorship.${status}`, entityType: 'mentorship_request', entityId: id, ip: actor.ip, data: { by: v.kind, reason: status === 'rejected' ? input.reason : undefined } });
    return this.detail(v, id);
  }

  /** A session of an approved mentorship, planned in the unified calendar (type «جلسه‌ی منتورینگ»). */
  async schedule(v: MentorshipViewer, actor: Actor, id: string, input: SessionInput): Promise<MentorshipRequestView> {
    const view = await this.detail(v, id);
    if (!view.canSchedule) throw new ForbiddenException('جلسه فقط برای منتورینگ تأییدشده‌ی در جریان، توسط منتور یا کوچ برنامه زمان‌بندی می‌شود.');
    const r = await this.load(v, id);
    const coaches = input.withCoach ? (await this.programs.staffOf([r.programId])).filter((s) => s.role === 'coach').map((s) => s.userId) : [];
    if (v.kind === 'coach' && !coaches.includes(actor.id) && input.withCoach) coaches.push(actor.id);
    await this.calendar.schedule(
      actor,
      {
        typeKey: 'mentoring',
        title: input.title,
        description: `موضوع منتورینگ: ${r.topic}`,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        timezone: input.timezone,
        location: input.location,
        meetingUrl: input.meetingUrl,
        programId: r.programId,
        companyId: r.companyId,
        responsibleId: r.mentorId,
        participantIds: uniq([r.mentorId!, ...coaches]),
        companyIds: [],
        relatedLabel: `منتورینگ: ${r.topic}`,
        notes: '',
        reason: '',
        version: null,
        acknowledgeConflicts: input.acknowledgeConflicts,
      },
      { module: SOURCE, id },
    );
    return this.detail(v, id);
  }

  /** The mentor's report of a session that has started; editable later, with a version check. */
  async saveReport(v: MentorshipViewer, actor: Actor, id: string, eventId: string, input: MentorshipReportInput): Promise<MentorshipRequestView> {
    const view = await this.detail(v, id);
    if (!view.canReport) throw new ForbiddenException('گزارش جلسه را منتور همین منتورینگ می‌نویسد.');
    const session = view.sessionsList.find((s) => s.event.id === eventId);
    if (!session) throw new NotFoundException('این جلسه در این منتورینگ نیست.');
    if (session.event.status === 'cancelled') throw new BadRequestException({ message: 'برای جلسه‌ی لغوشده گزارش نوشته نمی‌شود.', code: 'cancelled' });
    if (new Date(session.event.startsAt) > new Date()) throw new BadRequestException({ message: 'گزارش جلسه بعد از شروع جلسه نوشته می‌شود.', code: 'future' });
    const data = { issues: input.issues, recommendations: input.recommendations, opportunities: input.opportunities, risks: input.risks, nextSteps: input.nextSteps, followUp: input.followUp, followUpDone: input.followUpDone };
    const existing = await this.prisma.client.mentorshipReport.findUnique({ where: { eventId } });
    if (existing) {
      if (input.version !== existing.version) throw this.stale();
      await this.prisma.client.mentorshipReport.update({ where: { id: existing.id }, data: { ...data, version: { increment: 1 } } });
    } else {
      if (input.version !== null) throw this.stale();
      await this.prisma.client.mentorshipReport.create({ data: { ...data, requestId: id, eventId, authorId: actor.id } });
    }
    await this.audit.record({ actorId: actor.id, action: existing ? 'mentorship_report.updated' : 'mentorship_report.created', entityType: 'mentorship_request', entityId: id, ip: actor.ip, data: { eventId, followUpDone: input.followUpDone } });
    return this.detail(v, id);
  }

  private stale() {
    return new ConflictException({ message: 'این مورد در همین فاصله تغییر کرده است. صفحه را دوباره باز کنید.', code: 'stale' });
  }
}
