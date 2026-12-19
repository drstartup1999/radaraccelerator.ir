import { Injectable, type OnModuleInit } from '@nestjs/common';
import { COURSE_PROGRESS_LABELS, POSITION_REPORT_LABELS } from '@radar/contracts';
import { PrismaService } from '../../core/prisma.service.js';
import { CompaniesService } from '../companies/companies.service.js';
import { ProgramsService } from '../programs/programs.module.js';
import { idOptions, iso, reportOptions, REPORT_ROW_GUARD, ReportSourceRegistry } from '../reporting/report-sources.js';

/**
 * Report source «مشارکت در دوره‌ها» (Admin §10.1 "Course participation and completion"; P-63): one row per
 * participant or graduate company and course of its program, with lessons done, quizzes passed and last activity.
 */
@Injectable()
export class LearningReportSource implements OnModuleInit {
  constructor(
    private readonly registry: ReportSourceRegistry,
    private readonly prisma: PrismaService,
    private readonly companies: CompaniesService,
    private readonly programs: ProgramsService,
  ) {}

  onModuleInit() {
    this.registry.register({
      key: 'course_progress',
      label: 'مشارکت در دوره‌ها',
      description: 'پیشرفت هر شرکت شرکت‌کننده یا فارغ‌التحصیل در دوره‌های برنامه‌اش: درس‌ها، آزمون‌ها و آخرین فعالیت.',
      group: 'آموزش',
      permission: 'programs.view',
      fields: async () => {
        const courses = await this.prisma.client.course.findMany({ where: { status: { not: 'draft' } }, select: { id: true, title: true }, orderBy: { createdAt: 'desc' }, take: 300 });
        return [
          { key: 'company', label: 'شرکت', type: 'text' },
          { key: 'program', label: 'برنامه', type: 'enum', options: idOptions(await this.programs.options()) },
          { key: 'position', label: 'وضعیت شرکت', type: 'enum', options: reportOptions({ participant: POSITION_REPORT_LABELS.participant, graduated: POSITION_REPORT_LABELS.graduated }) },
          { key: 'course', label: 'دوره', type: 'enum', options: idOptions(courses) },
          { key: 'progress', label: 'وضعیت یادگیری', type: 'enum', options: reportOptions(COURSE_PROGRESS_LABELS) },
          { key: 'done', label: 'درس‌های گذرانده', type: 'number', sum: true },
          { key: 'lessons', label: 'تعداد درس‌ها', type: 'number' },
          { key: 'percent', label: 'درصد پیشرفت', type: 'number' },
          { key: 'quizzesPassed', label: 'آزمون‌های قبول‌شده', type: 'number', sum: true },
          { key: 'lastActivity', label: 'آخرین فعالیت', type: 'date' },
        ];
      },
      defaultColumns: ['company', 'course', 'progress', 'percent', 'lastActivity'],
      defaultSort: { field: 'percent', dir: 'desc' },
      load: async (limit) => {
        const enrollments = (await this.companies.enrollmentRows(REPORT_ROW_GUARD)).filter((e) => e.position === 'participant' || e.position === 'graduated');
        if (!enrollments.length) return [];
        const programIds = [...new Set(enrollments.map((e) => e.programId))];
        const links = await this.prisma.client.courseProgram.findMany({
          where: { programId: { in: programIds }, course: { status: { not: 'draft' } } },
          select: { programId: true, course: { select: { id: true, lessons: { where: { archivedAt: null }, select: { id: true } } } } },
        });
        const eIds = enrollments.map((e) => e.enrollmentId);
        const [done, quizzes] = await Promise.all([
          this.prisma.client.lessonCompletion.findMany({ where: { enrollmentId: { in: eIds } }, select: { enrollmentId: true, lessonId: true, completedAt: true } }),
          this.prisma.client.quizAttempt.findMany({ where: { enrollmentId: { in: eIds } }, select: { enrollmentId: true, lessonId: true, passed: true, createdAt: true } }),
        ]);
        const doneBy = new Map<string, Map<string, Date>>();
        for (const d of done) (doneBy.get(d.enrollmentId) ?? doneBy.set(d.enrollmentId, new Map()).get(d.enrollmentId)!).set(d.lessonId, d.completedAt);
        const quizBy = new Map<string, typeof quizzes>();
        for (const q of quizzes) (quizBy.get(q.enrollmentId) ?? quizBy.set(q.enrollmentId, []).get(q.enrollmentId)!).push(q);
        const out = [];
        for (const e of enrollments) {
          for (const link of links.filter((l) => l.programId === e.programId)) {
            const lessonIds = new Set(link.course.lessons.map((l) => l.id));
            const mine = doneBy.get(e.enrollmentId) ?? new Map<string, Date>();
            const doneDates = [...mine].filter(([id]) => lessonIds.has(id)).map(([, at]) => at);
            const attempts = (quizBy.get(e.enrollmentId) ?? []).filter((q) => lessonIds.has(q.lessonId));
            const total = lessonIds.size;
            const n = doneDates.length;
            const last = [...doneDates, ...attempts.map((a) => a.createdAt)].sort((a, b) => b.getTime() - a.getTime())[0] ?? null;
            out.push({
              company: e.companyName,
              program: e.programId,
              position: e.position,
              course: link.course.id,
              progress: n === 0 ? 'not_started' : total > 0 && n >= total ? 'completed' : 'in_progress',
              done: n,
              lessons: total,
              percent: total ? Math.round((n / total) * 100) : 0,
              quizzesPassed: new Set(attempts.filter((a) => a.passed).map((a) => a.lessonId)).size,
              lastActivity: iso(last),
            });
            if (out.length >= limit) return out;
          }
        }
        return out;
      },
    });
  }
}
