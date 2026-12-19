import { ForbiddenException, Injectable } from '@nestjs/common';
import { ANNOUNCEMENT_LIMITS, type AdminAnnouncementsView, type AnnouncementInput, type AnnouncementView, type CompanyAnnouncementsView } from '@radar/contracts';
import { DomainEvents } from '../../core/events.js';
import { PrismaService } from '../../core/prisma.service.js';
import { AccessService } from '../access/access.service.js';
import { AuditService } from '../audit/audit.service.js';
import { CompaniesService } from '../companies/companies.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';
import { ProgramsService } from '../programs/programs.module.js';

type Actor = { id: string; ip: string | null };

/**
 * Announcements from the accelerator team (Company §13.5 G; 7.4c, P-71). support.manage sends one to the
 * companies taking part in a program (or in every program); it reaches them as a notification and stays in their
 * «اطلاعیه‌ها» tab. Sent once, never edited (append-only in the database).
 */
@Injectable()
export class AnnouncementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
    private readonly companies: CompaniesService,
    private readonly programs: ProgramsService,
    private readonly users: UserDirectoryService,
    private readonly events: DomainEvents,
  ) {}

  private async views(rows: { id: string; title: string; body: string; programId: string | null; createdAt: Date; createdById: string }[]): Promise<AnnouncementView[]> {
    const [titles, names] = await Promise.all([
      this.programs.titles(rows.map((r) => r.programId).filter((x): x is string => !!x)),
      this.users.basics(rows.map((r) => r.createdById)),
    ]);
    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      body: r.body,
      program: r.programId ? (titles.get(r.programId) ?? '—') : null,
      createdAt: r.createdAt.toISOString(),
      createdBy: names.get(r.createdById)?.fullName ?? '—',
    }));
  }

  async adminList(userId: string): Promise<AdminAnnouncementsView> {
    const [rows, options, canManage] = await Promise.all([
      this.prisma.client.announcement.findMany({ orderBy: { createdAt: 'desc' }, take: 100, include: { recipients: { select: { companyId: true } } } }),
      this.programs.options(),
      this.access.can(userId, 'support.manage'),
    ]);
    const participants = await this.companies.participants(options.map((p) => p.id));
    const per = new Map<string, number>();
    for (const p of participants) per.set(p.programId, (per.get(p.programId) ?? 0) + 1);
    const members = await this.companies.members([...new Set(rows.flatMap((r) => r.recipients.map((x) => x.companyId)))]);
    const views = await this.views(rows);
    return {
      canManage,
      allParticipants: new Set(participants.map((p) => p.id)).size,
      programs: options.map((p) => ({ id: p.id, title: p.title, participants: per.get(p.id) ?? 0 })),
      items: views.map((v, i) => {
        const ids = new Set(rows[i]!.recipients.map((x) => x.companyId));
        return { ...v, companies: ids.size, people: members.filter((m) => ids.has(m.companyId)).length };
      }),
    };
  }

  async send(actor: Actor, input: AnnouncementInput): Promise<AdminAnnouncementsView> {
    if (!(await this.access.can(actor.id, 'support.manage'))) throw new ForbiddenException('فرستادن اطلاعیه مجوز «پشتیبانی و ارتباطات — مدیریت» می‌خواهد.');
    const programIds = input.programId ? [input.programId] : (await this.programs.options()).map((p) => p.id);
    const companyIds = [...new Set((await this.companies.participants(programIds)).map((p) => p.id))];
    if (!companyIds.length) throw new ForbiddenException('هیچ شرکتی اکنون در این برنامه شرکت نمی‌کند؛ اطلاعیه گیرنده‌ای ندارد.');
    const a = await this.prisma.client.announcement.create({
      data: { title: input.title, body: input.body, programId: input.programId || null, createdById: actor.id, recipients: { create: companyIds.map((companyId) => ({ companyId })) } },
    });
    await this.audit.record({ actorId: actor.id, action: 'notification.announcement_sent', entityType: 'announcement', entityId: a.id, ip: actor.ip, data: { title: a.title, programId: a.programId, companies: companyIds.length } });
    await this.events.publish({ type: 'announcement.published', actorId: actor.id, audience: { companyIds }, ref: { kind: 'announcement', id: a.id }, subject: a.title });
    return this.adminList(actor.id);
  }

  /** What one company has received, newest first. Only announcements addressed to it. */
  async forCompany(userId: string): Promise<CompanyAnnouncementsView> {
    const companyId = (await this.companies.membershipsFor([userId])).get(userId)?.id;
    if (!companyId) throw new ForbiddenException('شما عضو هیچ شرکتی نیستید.');
    const rows = await this.prisma.client.announcement.findMany({ where: { recipients: { some: { companyId } } }, orderBy: { createdAt: 'desc' }, take: ANNOUNCEMENT_LIMITS.pageSize * 5 });
    return { items: await this.views(rows) };
  }
}
