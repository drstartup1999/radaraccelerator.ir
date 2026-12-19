import { Injectable, type OnModuleInit } from '@nestjs/common';
import { EVENT_STATUS_LABELS } from '@radar/contracts';
import { PrismaService } from '../../core/prisma.service.js';
import { CompaniesService } from '../companies/companies.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';
import { ProgramsService } from '../programs/programs.module.js';
import { idOptions, iso, reportOptions, ReportSourceRegistry } from '../reporting/report-sources.js';

/** Report source «جلسه‌ها و رویدادها» (Admin §10.1 "Meetings and events"; P-63). */
@Injectable()
export class CalendarReportSource implements OnModuleInit {
  constructor(
    private readonly registry: ReportSourceRegistry,
    private readonly prisma: PrismaService,
    private readonly companies: CompaniesService,
    private readonly programs: ProgramsService,
    private readonly users: UserDirectoryService,
  ) {}

  onModuleInit() {
    this.registry.register({
      key: 'events',
      label: 'جلسه‌ها و رویدادها',
      description: 'رویدادهای تقویم: نوع، زمان، مدت، وضعیت، برگزارکننده، شرکت‌کنندگان و ثبت صورت‌جلسه.',
      group: 'جلسه‌ها و فعالیت کوچ و منتور',
      permission: 'programs.view',
      fields: async () => {
        const types = await this.prisma.client.eventType.findMany({ select: { id: true, label: true }, orderBy: { sortOrder: 'asc' } });
        return [
          { key: 'title', label: 'عنوان', type: 'text' },
          { key: 'type', label: 'نوع رویداد', type: 'enum', options: idOptions(types) },
          { key: 'program', label: 'برنامه', type: 'enum', options: idOptions(await this.programs.options()) },
          { key: 'company', label: 'شرکت', type: 'text' },
          { key: 'startsAt', label: 'زمان شروع', type: 'date' },
          { key: 'minutes', label: 'مدت (دقیقه)', type: 'number', sum: true },
          { key: 'status', label: 'وضعیت', type: 'enum', options: reportOptions(EVENT_STATUS_LABELS) },
          { key: 'organizer', label: 'برگزارکننده', type: 'text' },
          { key: 'responsible', label: 'مسئول', type: 'text' },
          { key: 'participants', label: 'تعداد شرکت‌کنندگان', type: 'number', sum: true },
          { key: 'rescheduled', label: 'دفعات جابه‌جایی', type: 'number', sum: true },
          { key: 'hasRecord', label: 'صورت‌جلسه دارد', type: 'bool' },
          { key: 'cancelReason', label: 'دلیل لغو', type: 'text' },
        ];
      },
      defaultColumns: ['title', 'type', 'startsAt', 'status', 'organizer', 'hasRecord'],
      defaultSort: { field: 'startsAt', dir: 'desc' },
      load: async (limit) => {
        const list = await this.prisma.client.calendarEvent.findMany({
          orderBy: { startsAt: 'desc' },
          take: limit,
          select: { title: true, typeId: true, programId: true, companyId: true, startsAt: true, endsAt: true, status: true, organizerId: true, responsibleId: true, rescheduled: true, cancelReason: true, record: { select: { id: true } }, _count: { select: { participants: true } } },
        });
        const [names, people] = await Promise.all([
          this.companies.names([...new Set(list.map((e) => e.companyId).filter((x): x is string => !!x))]),
          this.users.basics([...new Set(list.flatMap((e) => [e.organizerId, e.responsibleId]).filter((x): x is string => !!x))]),
        ]);
        return list.map((e) => ({
          title: e.title,
          type: e.typeId,
          program: e.programId,
          company: e.companyId ? (names.get(e.companyId) ?? null) : null,
          startsAt: iso(e.startsAt),
          minutes: Math.round((e.endsAt.getTime() - e.startsAt.getTime()) / 60_000),
          status: e.status,
          organizer: people.get(e.organizerId)?.fullName ?? null,
          responsible: e.responsibleId ? (people.get(e.responsibleId)?.fullName ?? null) : null,
          participants: e._count.participants,
          rescheduled: e.rescheduled,
          hasRecord: !!e.record,
          cancelReason: e.cancelReason,
        }));
      },
    });
  }
}
