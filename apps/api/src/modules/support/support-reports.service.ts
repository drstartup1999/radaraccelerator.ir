import { BadRequestException, Injectable } from '@nestjs/common';
import {
  financeBucketLabel,
  financeBucketOf,
  financeBuckets,
  financeReportPreset,
  SUPPORT_REPORT_PRESETS,
  TICKET_PRIORITIES,
  tehranDayEnd,
  tehranDayStart,
  tehranYmd,
  ymdSpan,
  type DurationStat,
  type SupportReport,
  type SupportReportQuery,
  type TicketPriority,
} from '@radar/contracts';
import { PrismaService } from '../../core/prisma.service.js';
import { AccessService } from '../access/access.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';

const minutes = (a: Date, b: Date) => (b.getTime() - a.getTime()) / 60_000;

function stat(values: number[]): DurationStat {
  if (!values.length) return { count: 0, avgMinutes: null, medianMinutes: null };
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return { count: s.length, avgMinutes: s.reduce((x, y) => x + y, 0) / s.length, medianMinutes: s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2 };
}

/**
 * Support performance report (spec §4 "Generate support performance reports"; 7.2b, P-61). Wall-clock durations:
 * first response = creation → first public answer (tickets created in the range); resolution = creation →
 * closing (tickets closed in the range). Internal notes never count as a response.
 */
@Injectable()
export class SupportReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly users: UserDirectoryService,
  ) {}

  private range(q: SupportReportQuery) {
    const today = tehranYmd(new Date());
    const fallback = financeReportPreset('30d', today);
    const from = q.from || (q.to ? q.to : fallback.from);
    const to = q.to || (q.from ? today : fallback.to);
    if (from > to) throw new BadRequestException({ message: 'تاریخ «از» باید پیش از «تا» باشد.', fields: { from: 'پیش از «تا» باشد.' } });
    return { from, to, start: tehranDayStart(from), end: tehranDayEnd(to) };
  }

  async report(query: SupportReportQuery): Promise<SupportReport> {
    const r = this.range(query);
    const during = { gte: r.start, lte: r.end };
    const [created, closedEvents, reopened, closedNow, openNow, awaitingNow, unassignedNow, messages, rated, categories, openByAgent] = await Promise.all([
      this.prisma.client.supportTicket.findMany({ where: { createdAt: during }, select: { id: true, createdAt: true, firstResponseAt: true, firstResponderId: true, outsideHours: true, priority: true, categoryId: true } }),
      this.prisma.client.ticketEvent.findMany({ where: { kind: 'closed', createdAt: during }, select: { ticketId: true, createdAt: true } }),
      this.prisma.client.ticketEvent.count({ where: { kind: 'reopened', createdAt: during } }),
      // Tickets still closed whose (last) closing falls in the range: resolution time.
      this.prisma.client.supportTicket.findMany({ where: { status: 'closed', resolvedAt: during }, select: { id: true, createdAt: true, resolvedAt: true, categoryId: true, assigneeId: true } }),
      this.prisma.client.supportTicket.count({ where: { status: { not: 'closed' } } }),
      this.prisma.client.supportTicket.count({ where: { status: { not: 'closed' }, lastFromCustomer: true } }),
      this.prisma.client.supportTicket.count({ where: { status: { not: 'closed' }, assigneeId: null } }),
      this.prisma.client.ticketMessage.groupBy({ by: ['authorId', 'internal'], where: { fromStaff: true, createdAt: during }, _count: { _all: true } }),
      this.prisma.client.supportTicket.findMany({ where: { ratedAt: during, rating: { not: null } }, select: { rating: true, assigneeId: true } }),
      this.prisma.client.ticketCategory.findMany({ orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] }),
      this.prisma.client.supportTicket.groupBy({ by: ['assigneeId'], where: { status: { not: 'closed' }, assigneeId: { not: null } }, _count: { _all: true } }),
    ]);

    // Chart: tickets created and closings per day (or Jalali month).
    const { bucket, keys } = financeBuckets(r.from, r.to);
    const withYear = bucket === 'month' && keys[0]?.split('-')[0] !== keys.at(-1)?.split('-')[0];
    const series = keys.map((key) => ({ key, label: financeBucketLabel(key, bucket, withYear), created: 0, closed: 0 }));
    const at = new Map(series.map((s) => [s.key, s]));
    for (const t of created) at.get(financeBucketOf(tehranYmd(t.createdAt), bucket))!.created++;
    for (const e of closedEvents) {
      const s = at.get(financeBucketOf(tehranYmd(e.createdAt), bucket));
      if (s) s.closed++;
    }

    // People: everyone who answered in the range, holds open tickets, or was assigned a rated or closed ticket.
    const agentIds = new Set<string>([...(await this.access.userIdsWithPermission('support.manage')), ...messages.map((m) => m.authorId), ...openByAgent.map((o) => o.assigneeId!).filter(Boolean)]);
    for (const t of closedNow) if (t.assigneeId) agentIds.add(t.assigneeId);
    const people = await this.users.basics([...agentIds]);
    const byAgent = [...agentIds]
      .map((id) => {
        const replies = messages.find((m) => m.authorId === id && !m.internal)?._count._all ?? 0;
        const notes = messages.find((m) => m.authorId === id && m.internal)?._count._all ?? 0;
        const theirRatings = rated.filter((x) => x.assigneeId === id).map((x) => x.rating!);
        return {
          id,
          name: people.get(id)?.fullName ?? '—',
          replies,
          notes,
          closed: closedNow.filter((t) => t.assigneeId === id).length,
          openNow: openByAgent.find((o) => o.assigneeId === id)?._count._all ?? 0,
          firstResponse: stat(created.filter((t) => t.firstResponderId === id && t.firstResponseAt).map((t) => minutes(t.createdAt, t.firstResponseAt!))),
          rating: { count: theirRatings.length, avg: theirRatings.length ? theirRatings.reduce((a, b) => a + b, 0) / theirRatings.length : null },
        };
      })
      .filter((a) => a.replies || a.notes || a.closed || a.openNow || a.rating.count)
      .sort((a, b) => b.replies - a.replies || a.name.localeCompare(b.name, 'fa'));

    const byCategory = categories
      .map((c) => ({
        id: c.id,
        name: c.name,
        created: created.filter((t) => t.categoryId === c.id).length,
        closed: closedNow.filter((t) => t.categoryId === c.id).length,
        resolution: stat(closedNow.filter((t) => t.categoryId === c.id).map((t) => minutes(t.createdAt, t.resolvedAt!))),
      }))
      .filter((c) => c.created || c.closed);

    const byPriority = Object.fromEntries(TICKET_PRIORITIES.map((p) => [p, created.filter((t) => t.priority === p).length])) as Record<TicketPriority, number>;
    const ratings = rated.map((x) => x.rating!);
    const distribution = [1, 2, 3, 4, 5].map((v) => ratings.filter((x) => x === v).length) as SupportReport['rating']['distribution'];
    const today = tehranYmd(new Date());
    const preset = SUPPORT_REPORT_PRESETS.find((p) => {
      const x = financeReportPreset(p, today);
      return x.from === r.from && x.to === r.to;
    });
    return {
      range: { from: r.from, to: r.to, days: ymdSpan(r.from, r.to), bucket, preset: preset ?? null },
      totals: {
        created: created.length,
        createdOutsideHours: created.filter((t) => t.outsideHours).length,
        closed: closedEvents.length,
        reopened,
        openNow,
        awaitingNow,
        unassignedNow,
      },
      firstResponse: stat(created.filter((t) => t.firstResponseAt).map((t) => minutes(t.createdAt, t.firstResponseAt!))),
      resolution: stat(closedNow.map((t) => minutes(t.createdAt, t.resolvedAt!))),
      rating: { count: ratings.length, avg: ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null, distribution },
      series,
      byAgent,
      byCategory,
      byPriority,
    };
  }
}
