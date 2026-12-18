import { mergeReviewQueues, tehranYmd, type TaskAwaitingReview } from '@radar/contracts';
import { PrismaService } from '../../core/prisma.service.js';
import { ReportService, type ReportOwner } from '../acceleration/report.service.js';
import { TaskService } from '../acceleration/task.service.js';

export type EnrollmentRef = { id: string; companyId: string; programId: string; createdAt: Date };

/** Report owners of enrollments: reports are owed from the Tehran day each became a participant (accepted). */
export async function reportOwners(prisma: PrismaService, enrollments: EnrollmentRef[]): Promise<ReportOwner[]> {
  if (!enrollments.length) return [];
  const rows = await prisma.client.lifecycleHistory.findMany({
    where: { enrollmentId: { in: enrollments.map((e) => e.id) }, toState: { startsWith: 'accepted:' } },
    orderBy: { at: 'asc' },
    select: { enrollmentId: true, at: true },
  });
  const since = new Map<string, string>();
  for (const r of rows) if (!since.has(r.enrollmentId)) since.set(r.enrollmentId, tehranYmd(r.at));
  return enrollments.map((e) => ({ enrollmentId: e.id, companyId: e.companyId, programId: e.programId, since: since.get(e.id) ?? tehranYmd(e.createdAt) }));
}

/** Task and report submissions waiting for a coach in these programs, oldest first, with company names. */
export async function reviewQueue(prisma: PrismaService, tasks: TaskService, reports: ReportService, programIds: string[], take: number): Promise<{ items: TaskAwaitingReview[]; total: number }> {
  const [t, r] = await Promise.all([tasks.awaitingReview(programIds, take), reports.awaitingReview(programIds, take)]);
  const merged = mergeReviewQueues({ items: t.items.map((i) => ({ ...i, companyName: '' })), total: t.total }, { items: r.items.map((i) => ({ ...i, companyName: '' })), total: r.total }, take);
  const companies = await prisma.client.company.findMany({ where: { id: { in: merged.items.map((i) => i.companyId) } }, select: { id: true, name: true } });
  const names = new Map(companies.map((c) => [c.id, c.name]));
  return { total: merged.total, items: merged.items.map((i) => ({ ...i, companyName: names.get(i.companyId) ?? '—' })) };
}

