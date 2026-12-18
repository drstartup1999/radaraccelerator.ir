import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { CoachCard, CompanyCoachView, ConversationRow, ConversationStatus, ConversationView } from '@radar/contracts';
import type { Prisma } from '@radar/db';
import { PrismaService } from '../../core/prisma.service.js';
import { AccessService } from '../access/access.service.js';
import { AuditService } from '../audit/audit.service.js';
import { CompaniesService } from '../companies/companies.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';
import { ProgramsService } from '../programs/programs.module.js';
import { MentorshipService, type Actor } from './mentorship.service.js';

type Row = Prisma.CoachConversationGetPayload<{ include: { _count: { select: { messages: true } } } }>;

/**
 * Who is looking (P-51):
 * - company: its own conversations; participants (communication active) start and answer them, applicants
 *   and graduates read the history only.
 * - coach: conversations of companies in their programs (the coach team, P-37); answers, starts and resolves.
 */
export type ConversationViewer =
  | { kind: 'company'; userId: string; companyId: string; programId: string | null; enrollmentId: string | null; write: boolean }
  | { kind: 'coach'; userId: string; programIds: string[] };

const NOT_FOUND = 'این گفت‌وگو پیدا نشد یا به آن دسترسی ندارید.';

/** Coach information and company–coach conversations (Company §13.5 A–B, Coach §3.5 D). */
@Injectable()
export class ConversationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly programs: ProgramsService,
    private readonly companies: CompaniesService,
    private readonly users: UserDirectoryService,
    private readonly mentorship: MentorshipService,
    private readonly audit: AuditService,
  ) {}

  async companyViewer(userId: string): Promise<Extract<ConversationViewer, { kind: 'company' }>> {
    const [{ enrollment }, nav, companies] = await Promise.all([this.access.context(userId, 'company'), this.access.navigation(userId, 'company'), this.companies.membershipsFor([userId])]);
    const company = companies.get(userId);
    if (!company) throw new ForbiddenException('شما عضو هیچ شرکتی نیستید.');
    const state = nav.items.find((i) => i.key === 'company.communication')?.state;
    const participation = await this.companies.participation(company.id, enrollment ? [enrollment.programId] : undefined);
    const write = state === 'active' && !!participation && !participation.graduated;
    return { kind: 'company', userId, companyId: company.id, programId: participation?.programId ?? enrollment?.programId ?? null, enrollmentId: participation?.enrollmentId ?? null, write };
  }

  async coachViewer(userId: string): Promise<Extract<ConversationViewer, { kind: 'coach' }>> {
    return { kind: 'coach', userId, programIds: (await this.programs.staffPrograms(userId, 'coach')).map((p) => p.id) };
  }

  private scope(v: ConversationViewer): Prisma.CoachConversationWhereInput {
    return v.kind === 'company' ? { companyId: v.companyId } : { programId: { in: v.programIds } };
  }

  private async rows(rows: Row[]): Promise<ConversationRow[]> {
    const [companies, programs] = await Promise.all([this.companies.names(rows.map((r) => r.companyId)), this.programs.titles(rows.map((r) => r.programId))]);
    return rows.map((r) => ({
      id: r.id,
      subject: r.subject,
      status: r.status as ConversationStatus,
      company: { id: r.companyId, name: companies.get(r.companyId) ?? '—' },
      program: { id: r.programId, name: programs.get(r.programId) ?? '—' },
      startedBy: r.startedBy as 'company' | 'coach',
      messages: r._count.messages,
      lastMessageAt: r.lastMessageAt.toISOString(),
      awaitingCoach: r.status === 'open' && r.lastFromCompany,
    }));
  }

  async list(v: ConversationViewer, filter?: 'awaiting' | ConversationStatus, companyId?: string): Promise<ConversationRow[]> {
    const where: Prisma.CoachConversationWhereInput = {
      ...this.scope(v),
      ...(companyId ? { companyId } : {}),
      ...(filter === 'awaiting' ? { status: 'open', lastFromCompany: true } : filter ? { status: filter } : {}),
    };
    const rows = await this.prisma.client.coachConversation.findMany({ where, include: { _count: { select: { messages: true } } }, orderBy: { lastMessageAt: 'desc' }, take: 200 });
    return this.rows(rows);
  }

  /** Waiting for a coach's answer, for dashboards and tab badges. */
  async awaiting(v: Extract<ConversationViewer, { kind: 'coach' }>): Promise<number> {
    return this.prisma.client.coachConversation.count({ where: { programId: { in: v.programIds }, status: 'open', lastFromCompany: true } });
  }

  /** The company's coaches: those tagged to its team, otherwise every coach of the program (D-05, D-06). */
  async companyCoaches(v: Extract<ConversationViewer, { kind: 'company' }>): Promise<CompanyCoachView> {
    const conversations = await this.list(v);
    if (!v.programId) return { canWrite: false, program: null, coaches: [], conversations };
    const [title, staff, tagged] = await Promise.all([this.programs.titles([v.programId]), this.programs.staffOf([v.programId]), v.enrollmentId ? this.companies.taggedCoaches(v.enrollmentId) : Promise.resolve([])]);
    const programCoaches = [...new Set(staff.filter((s) => s.role === 'coach').map((s) => s.userId))];
    const ids = tagged.length ? tagged : programCoaches;
    const [people, profiles] = await Promise.all([this.users.basics(ids), Promise.all(ids.map((id) => this.mentorship.profile(id)))]);
    const coaches: CoachCard[] = ids
      .filter((id) => people.get(id)?.active !== false)
      .map((id) => ({ id, name: people.get(id)?.fullName ?? '—', assigned: tagged.includes(id), profile: profiles[ids.indexOf(id)] ?? null }));
    return { canWrite: v.write, program: { id: v.programId, name: title.get(v.programId) ?? '—' }, coaches, conversations };
  }

  async detail(v: ConversationViewer, id: string): Promise<ConversationView> {
    const r = await this.prisma.client.coachConversation.findFirst({ where: { id, ...this.scope(v) }, include: { _count: { select: { messages: true } }, messages: { orderBy: { createdAt: 'asc' } } } });
    if (!r) throw new NotFoundException(NOT_FOUND);
    const [row] = await this.rows([r]);
    const people = await this.users.basics(r.messages.map((m) => m.authorId));
    const coachSide = v.kind === 'coach';
    // Coaches can answer graduated companies' history but not start new threads with them; participants only post while active.
    const participation = coachSide ? await this.companies.participation(r.companyId, [r.programId]) : null;
    const open = coachSide ? !!participation && !participation.graduated : v.write && v.enrollmentId === r.enrollmentId;
    return {
      ...row!,
      thread: r.messages.map((m) => ({ id: m.id, side: m.fromCompany ? 'company' : 'coach', author: people.get(m.authorId)?.fullName ?? '—', body: m.body, at: m.createdAt.toISOString() })),
      canPost: open,
      canResolve: coachSide && open,
    };
  }

  async start(v: ConversationViewer, actor: Actor, input: { companyId?: string; subject: string; body: string }): Promise<ConversationView> {
    let target: { enrollmentId: string; companyId: string; programId: string };
    if (v.kind === 'company') {
      if (!v.write || !v.enrollmentId || !v.programId) throw new ForbiddenException('گفت‌وگو با کوچ‌ها برای شرکت‌های در حال اجرای برنامه است.');
      target = { enrollmentId: v.enrollmentId, companyId: v.companyId, programId: v.programId };
    } else {
      if (!input.companyId) throw new NotFoundException('شرکت را انتخاب کنید.');
      const p = await this.companies.participation(input.companyId, v.programIds);
      if (!p || p.graduated) throw new NotFoundException('این شرکت در برنامه‌های شما شرکت‌کننده‌ی فعال نیست.');
      target = { enrollmentId: p.enrollmentId, companyId: p.companyId, programId: p.programId };
    }
    const fromCompany = v.kind === 'company';
    const c = await this.prisma.client.$transaction(async (tx) => {
      const created = await tx.coachConversation.create({ data: { ...target, subject: input.subject, startedBy: v.kind, createdById: actor.id, lastFromCompany: fromCompany } });
      await tx.coachMessage.create({ data: { conversationId: created.id, authorId: actor.id, fromCompany, body: input.body } });
      return created;
    });
    await this.audit.record({ actorId: actor.id, action: 'conversation.started', entityType: 'coach_conversation', entityId: c.id, ip: actor.ip, data: { companyId: target.companyId, by: v.kind } });
    return this.detail(v, c.id);
  }

  async post(v: ConversationViewer, actor: Actor, id: string, body: string): Promise<ConversationView> {
    const current = await this.detail(v, id);
    if (!current.canPost) throw new ForbiddenException('در این گفت‌وگو نمی‌توانید پیام بفرستید.');
    const fromCompany = v.kind === 'company';
    await this.prisma.client.$transaction(async (tx) => {
      await tx.coachMessage.create({ data: { conversationId: id, authorId: actor.id, fromCompany, body } });
      // A new message from the company reopens a resolved conversation.
      await tx.coachConversation.update({ where: { id }, data: { lastMessageAt: new Date(), lastFromCompany: fromCompany, ...(fromCompany && current.status === 'resolved' ? { status: 'open', resolvedAt: null, resolvedById: null } : {}) } });
    });
    await this.audit.record({ actorId: actor.id, action: 'conversation.message', entityType: 'coach_conversation', entityId: id, ip: actor.ip, data: { by: v.kind } });
    return this.detail(v, id);
  }

  async setResolved(v: Extract<ConversationViewer, { kind: 'coach' }>, actor: Actor, id: string, resolved: boolean): Promise<ConversationView> {
    const current = await this.detail(v, id);
    if (!current.canResolve) throw new ForbiddenException('این گفت‌وگو تغییر نمی‌کند.');
    if ((current.status === 'resolved') === resolved) throw new ConflictException(resolved ? 'این گفت‌وگو پیش‌تر حل شده است.' : 'این گفت‌وگو باز است.');
    await this.prisma.client.coachConversation.update({ where: { id }, data: resolved ? { status: 'resolved', resolvedAt: new Date(), resolvedById: actor.id } : { status: 'open', resolvedAt: null, resolvedById: null } });
    await this.audit.record({ actorId: actor.id, action: resolved ? 'conversation.resolved' : 'conversation.reopened', entityType: 'coach_conversation', entityId: id, ip: actor.ip, data: {} });
    return this.detail(v, id);
  }
}
