import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import {
  applyReport,
  PERMISSION_AREAS,
  REPORT_LIMITS,
  REPORT_PAGE_SIZE,
  reportCsvCell,
  reportCsvHeader,
  reportDefinitionProblems,
  reportDefinitionSchema,
  tehranYmd,
  toCsv,
  type AdminPermission,
  type ReportBuilderHome,
  type ReportDefinition,
  type ReportFieldDef,
  type ReportResult,
  type ReportSourceView,
  type SavedReportInput,
  type SavedReportRow,
} from '@radar/contracts';
import { PrismaService } from '../../core/prisma.service.js';
import { AccessService } from '../access/access.service.js';
import { AuditService } from '../audit/audit.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';
import { ReportSourceRegistry, type ReportSource } from './report-sources.js';
import { writeXlsx } from './spreadsheet.js';

interface Actor { id: string; ip: string | null }

/** The picker's order; sources a later module adds come after these. */
const SOURCE_ORDER = ['enrollments', 'applications', 'tasks', 'periodic_reports', 'course_progress', 'events', 'mentorship', 'orders', 'tickets'];
const STALE = 'این گزارش را کس دیگری هم‌زمان تغییر داده است. صفحه را تازه کنید.';

function permLabel(p: AdminPermission): string {
  for (const a of PERMISSION_AREAS) {
    for (const l of Object.values(a.levels)) if (l?.permission === p) return `${a.label} — ${l.label}`;
    for (const x of a.extra ?? []) if (x.permission === p) return `${a.label} — ${x.label}`;
  }
  return p;
}

/**
 * Report builder (Admin §10.1; 7.3b, P-63): runs a definition over a source's rows, saves definitions and exports
 * CSV. Reading needs reports.view plus the source's permission; export needs reports.export (plus the source's
 * export permission, e.g. finance.export). Every export and every change of a saved report is audited.
 */
@Injectable()
export class ReportBuilderService {
  constructor(
    private readonly registry: ReportSourceRegistry,
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
    private readonly users: UserDirectoryService,
  ) {}

  private async perms(userId: string): Promise<Set<AdminPermission>> {
    const me = await this.access.me(userId);
    const set = new Set(me.adminPermissions);
    if (!set.has('reports.view')) throw new ForbiddenException('گزارش‌ساز مجوز «گزارش‌ها و تحلیل — دیدن» می‌خواهد.');
    return set;
  }

  private sources(): ReportSource[] {
    const rank = (k: string) => (SOURCE_ORDER.includes(k) ? SOURCE_ORDER.indexOf(k) : SOURCE_ORDER.length);
    return [...this.registry.list()].sort((a, b) => rank(a.key) - rank(b.key));
  }

  private async view(s: ReportSource, perms: Set<AdminPermission>): Promise<ReportSourceView> {
    const fields = await s.fields();
    return {
      key: s.key,
      label: s.label,
      description: s.description,
      group: s.group,
      fields,
      defaultColumns: s.defaultColumns,
      defaultSort: s.defaultSort,
      locked: perms.has(s.permission) ? null : `این منبع مجوز «${permLabel(s.permission)}» می‌خواهد.`,
      canExport: perms.has('reports.export') && (!s.exportPermission || perms.has(s.exportPermission)),
    };
  }

  async home(userId: string): Promise<ReportBuilderHome> {
    const perms = await this.perms(userId);
    const sources = await Promise.all(this.sources().map((s) => this.view(s, perms)));
    const rows = await this.prisma.client.savedReport.findMany({ where: { OR: [{ ownerId: userId }, { shared: true }] }, orderBy: { updatedAt: 'desc' }, take: 300 });
    const people = await this.users.basics([...new Set(rows.map((r) => r.ownerId))]);
    const byKey = new Map(sources.map((s) => [s.key, s]));
    return {
      sources,
      saved: rows.map((r): SavedReportRow => {
        const src = byKey.get(r.source);
        return {
          id: r.id,
          name: r.name,
          description: r.description,
          shared: r.shared,
          source: r.source,
          sourceLabel: src?.label ?? 'منبع حذف‌شده',
          owner: { id: r.ownerId, name: people.get(r.ownerId)?.fullName ?? 'کاربر حذف‌شده' },
          mine: r.ownerId === userId,
          available: !!src && !src.locked,
          definition: r.definition as unknown as ReportDefinition,
          version: r.version,
          updatedAt: r.updatedAt.toISOString(),
        };
      }),
    };
  }

  /** Parses the `r` parameter and checks it against the source (400 with the problems in Persian). */
  private async prepare(raw: string | ReportDefinition, perms: Set<AdminPermission>): Promise<{ def: ReportDefinition; source: ReportSource; view: ReportSourceView; fields: ReportFieldDef[] }> {
    let json: unknown = raw;
    if (typeof raw === 'string') {
      try {
        json = JSON.parse(raw);
      } catch {
        throw new BadRequestException({ statusCode: 400, message: 'تعریف گزارش خوانا نیست.' });
      }
    }
    const parsed = reportDefinitionSchema.safeParse(json);
    if (!parsed.success) throw new BadRequestException({ statusCode: 400, message: parsed.error.issues[0]?.message ?? 'تعریف گزارش نامعتبر است.' });
    const def = parsed.data;
    const source = this.registry.get(def.source);
    if (!source) throw new NotFoundException('این منبع داده وجود ندارد.');
    const view = await this.view(source, perms);
    if (view.locked) throw new ForbiddenException(view.locked);
    const problems = reportDefinitionProblems(def, view.fields);
    if (problems.length) throw new BadRequestException({ statusCode: 400, message: problems[0], problems });
    return { def, source, view, fields: view.fields };
  }

  private async compute(def: ReportDefinition, source: ReportSource, fields: ReportFieldDef[]) {
    const { rows, truncated } = await this.registry.rows(source);
    return { all: applyReport(rows, fields, def), scanned: rows.length, truncated };
  }

  async run(userId: string, raw: string, page: number): Promise<ReportResult> {
    const perms = await this.perms(userId);
    const { def, source, view, fields } = await this.prepare(raw, perms);
    const { all, scanned, truncated } = await this.compute(def, source, fields);
    const byKey = new Map(fields.map((f) => [f.key, f]));
    const columns = def.columns.map((c) => byKey.get(c)!);
    const pages = Math.max(1, Math.ceil(all.length / REPORT_PAGE_SIZE));
    const p = Math.min(page, pages);
    const totals: Record<string, number> = {};
    for (const c of columns) if (c.sum) totals[c.key] = all.reduce((s, r) => s + (typeof r[c.key] === 'number' ? (r[c.key] as number) : 0), 0);
    return {
      definition: def,
      source: view,
      columns,
      rows: all.slice((p - 1) * REPORT_PAGE_SIZE, p * REPORT_PAGE_SIZE).map((r) => def.columns.map((c) => r[c] ?? null)),
      total: all.length,
      scanned,
      truncated,
      page: p,
      pageSize: REPORT_PAGE_SIZE,
      totals,
    };
  }

  async export(actor: Actor, raw: string, format: 'csv' | 'xlsx'): Promise<{ filename: string; body: string | Buffer; mime: string; rows: number }> {
    const perms = await this.perms(actor.id);
    const { def, source, view, fields } = await this.prepare(raw, perms);
    if (!view.canExport) throw new ForbiddenException(`خروجی گرفتن مجوز «${permLabel('reports.export')}»${source.exportPermission ? ` و «${permLabel(source.exportPermission)}»` : ''} می‌خواهد.`);
    const { all, truncated } = await this.compute(def, source, fields);
    const byKey = new Map(fields.map((f) => [f.key, f]));
    const columns = def.columns.map((c) => byKey.get(c)!);
    const header = columns.map(reportCsvHeader);
    const cells = all.map((r) => columns.map((c) => reportCsvCell(c, r[c.key] ?? null)));
    const body = format === 'xlsx' ? await writeXlsx(source.label, header, cells, columns.map((c) => c.type === 'money' || c.type === 'number')) : toCsv(header, cells);
    await this.audit.record({ actorId: actor.id, action: 'report_builder.exported', entityType: 'report_source', entityId: source.key, ip: actor.ip, data: { source: source.key, format, rows: all.length, truncated, definition: def } });
    return {
      filename: `radar-${source.key}-${tehranYmd(new Date())}.${format}`,
      body,
      mime: format === 'xlsx' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'text/csv; charset=utf-8',
      rows: all.length,
    };
  }

  // ─── Saved reports ─────────────────────────────────────────────────────────

  private async own(userId: string, id: string, perms: Set<AdminPermission>) {
    const r = await this.prisma.client.savedReport.findUnique({ where: { id } });
    if (!r || (r.ownerId !== userId && !r.shared)) throw new NotFoundException('این گزارش پیدا نشد.');
    if (r.ownerId !== userId && !perms.has('system.manage')) throw new ForbiddenException('فقط سازنده‌ی گزارش (یا مدیر سیستم) می‌تواند آن را تغییر دهد.');
    return r;
  }

  async create(actor: Actor, input: SavedReportInput): Promise<{ id: string }> {
    const perms = await this.perms(actor.id);
    const { def } = await this.prepare(input.definition, perms);
    const count = await this.prisma.client.savedReport.count({ where: { ownerId: actor.id } });
    if (count >= REPORT_LIMITS.saved) throw new BadRequestException({ statusCode: 400, message: `حداکثر ${REPORT_LIMITS.saved} گزارش ذخیره‌شده برای هر نفر.` });
    const r = await this.prisma.client.savedReport.create({ data: { name: input.name, description: input.description, shared: input.shared, source: def.source, definition: def as object, ownerId: actor.id } });
    await this.audit.record({ actorId: actor.id, action: 'report_builder.saved', entityType: 'saved_report', entityId: r.id, ip: actor.ip, data: { name: r.name, shared: r.shared, definition: def } });
    return { id: r.id };
  }

  async update(actor: Actor, id: string, input: SavedReportInput & { version: number }): Promise<{ id: string }> {
    const perms = await this.perms(actor.id);
    const before = await this.own(actor.id, id, perms);
    const { def } = await this.prepare(input.definition, perms);
    const done = await this.prisma.client.savedReport.updateMany({ where: { id, version: input.version }, data: { name: input.name, description: input.description, shared: input.shared, source: def.source, definition: def as object, version: { increment: 1 } } });
    if (!done.count) throw new ConflictException({ message: STALE });
    await this.audit.record({
      actorId: actor.id, action: 'report_builder.updated', entityType: 'saved_report', entityId: id, ip: actor.ip,
      data: { before: { name: before.name, description: before.description, shared: before.shared, definition: before.definition }, after: { name: input.name, description: input.description, shared: input.shared, definition: def } },
    });
    return { id };
  }

  async remove(actor: Actor, id: string): Promise<void> {
    const perms = await this.perms(actor.id);
    const r = await this.own(actor.id, id, perms);
    await this.prisma.client.savedReport.delete({ where: { id } });
    // The audit entry keeps the whole definition, so a deleted report can be rebuilt.
    await this.audit.record({ actorId: actor.id, action: 'report_builder.deleted', entityType: 'saved_report', entityId: id, ip: actor.ip, data: { name: r.name, description: r.description, shared: r.shared, owner: r.ownerId, definition: r.definition } });
  }
}
