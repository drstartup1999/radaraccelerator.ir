import { Injectable, type OnModuleInit } from '@nestjs/common';
import { MENTORSHIP_STATUS_LABELS } from '@radar/contracts';
import { PrismaService } from '../../core/prisma.service.js';
import { CompaniesService } from '../companies/companies.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';
import { ProgramsService } from '../programs/programs.module.js';
import { idOptions, iso, reportOptions, ReportSourceRegistry } from '../reporting/report-sources.js';

/** Report source «فعالیت منتورینگ» (Admin §10.1 "Coach and Mentor activity"; P-63): requests, mentors and session reports. */
@Injectable()
export class MentorshipReportSource implements OnModuleInit {
  constructor(
    private readonly registry: ReportSourceRegistry,
    private readonly prisma: PrismaService,
    private readonly companies: CompaniesService,
    private readonly programs: ProgramsService,
    private readonly users: UserDirectoryService,
  ) {}

  onModuleInit() {
    this.registry.register({
      key: 'mentorship',
      label: 'فعالیت منتورینگ',
      description: 'درخواست‌های منتورینگ: منتور، کوچ پیشنهاددهنده، وضعیت، تعداد جلسه‌های گزارش‌شده و پیگیری‌ها.',
      group: 'جلسه‌ها و فعالیت کوچ و منتور',
      permission: 'companies.view',
      fields: async () => [
        { key: 'company', label: 'شرکت', type: 'text' },
        { key: 'program', label: 'برنامه', type: 'enum', options: idOptions(await this.programs.options()) },
        { key: 'topic', label: 'موضوع', type: 'text' },
        { key: 'mentor', label: 'منتور', type: 'text' },
        { key: 'recommendedBy', label: 'کوچ پیشنهاددهنده', type: 'text' },
        { key: 'status', label: 'وضعیت', type: 'enum', options: reportOptions(MENTORSHIP_STATUS_LABELS) },
        { key: 'createdAt', label: 'تاریخ درخواست', type: 'date' },
        { key: 'decidedAt', label: 'تاریخ تصمیم', type: 'date' },
        { key: 'sessions', label: 'جلسه‌های گزارش‌شده', type: 'number', sum: true },
        { key: 'openFollowUps', label: 'پیگیری‌های باز', type: 'number', sum: true },
        { key: 'lastReportAt', label: 'آخرین گزارش جلسه', type: 'date' },
      ],
      defaultColumns: ['company', 'topic', 'mentor', 'status', 'sessions', 'lastReportAt'],
      defaultSort: { field: 'createdAt', dir: 'desc' },
      load: async (limit) => {
        const list = await this.prisma.client.mentorshipRequest.findMany({
          orderBy: { createdAt: 'desc' },
          take: limit,
          select: { companyId: true, programId: true, topic: true, mentorId: true, recommendedById: true, status: true, createdAt: true, decidedAt: true, reports: { select: { createdAt: true, followUp: true, followUpDone: true } } },
        });
        const [names, people] = await Promise.all([
          this.companies.names([...new Set(list.map((r) => r.companyId))]),
          this.users.basics([...new Set(list.flatMap((r) => [r.mentorId, r.recommendedById]).filter((x): x is string => !!x))]),
        ]);
        return list.map((r) => ({
          company: names.get(r.companyId) ?? null,
          program: r.programId,
          topic: r.topic,
          mentor: r.mentorId ? (people.get(r.mentorId)?.fullName ?? null) : null,
          recommendedBy: r.recommendedById ? (people.get(r.recommendedById)?.fullName ?? null) : null,
          status: r.status,
          createdAt: iso(r.createdAt),
          decidedAt: iso(r.decidedAt),
          sessions: r.reports.length,
          openFollowUps: r.reports.filter((x) => x.followUp.trim() && !x.followUpDone).length,
          lastReportAt: iso(r.reports.map((x) => x.createdAt).sort((a, b) => b.getTime() - a.getTime())[0]),
        }));
      },
    });
  }
}
