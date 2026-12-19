import { Global, Injectable, Module } from '@nestjs/common';
import { DashboardWidgetRegistry } from './dashboard-widgets.js';
import { ImportTargetRegistry } from './import-targets.js';
import { REPORT_MAX_ROWS, type AdminPermission, type ReportFieldDef, type BuilderRow } from '@radar/contracts';

/**
 * Report builder sources (Admin §10.1; 7.3b, P-63). Each module registers the sources it owns from its own
 * providers (reading only its own tables and other modules' public services); the builder only runs them.
 */
export interface ReportSource {
  key: string;
  label: string;
  description: string;
  /** Picker section, e.g. «شرکت‌ها و برنامه‌ها». */
  group: string;
  /** Admin permission needed on top of reports.view. */
  permission: AdminPermission;
  /** A further permission export needs on top of reports.export (finance: finance.export). */
  exportPermission?: AdminPermission;
  /** Fields, built per request so enum options (programs, event types, …) stay current. */
  fields(): Promise<ReportFieldDef[]>;
  defaultColumns: string[];
  defaultSort: { field: string; dir: 'asc' | 'desc' } | null;
  /** Newest first, at most `limit` rows (the builder asks for one more to know when it was cut). */
  load(limit: number): Promise<BuilderRow[]>;
}

@Injectable()
export class ReportSourceRegistry {
  private readonly sources = new Map<string, ReportSource>();
  private order: string[] = [];

  register(source: ReportSource): void {
    if (this.sources.has(source.key)) throw new Error(`Report source ${source.key} is registered twice`);
    this.sources.set(source.key, source);
    this.order.push(source.key);
  }

  get(key: string): ReportSource | undefined {
    return this.sources.get(key);
  }

  list(): ReportSource[] {
    return this.order.map((k) => this.sources.get(k)!);
  }

  async rows(source: ReportSource): Promise<{ rows: BuilderRow[]; truncated: boolean }> {
    const rows = await source.load(REPORT_MAX_ROWS + 1);
    return rows.length > REPORT_MAX_ROWS ? { rows: rows.slice(0, REPORT_MAX_ROWS), truncated: true } : { rows, truncated: false };
  }
}

@Global()
@Module({ providers: [ReportSourceRegistry, ImportTargetRegistry, DashboardWidgetRegistry], exports: [ReportSourceRegistry, ImportTargetRegistry, DashboardWidgetRegistry] })
export class ReportSourcesModule {}

/** Enum options from a label map, in its order. */
export const reportOptions = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }));
export const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);
export const money = (v: bigint | null | undefined) => (v === null || v === undefined ? null : Number(v));
export const idOptions = (list: { id: string; title?: string; name?: string; label?: string }[]) => list.map((x) => ({ value: x.id, label: x.title ?? x.name ?? x.label ?? x.id }));
/** Upper bound when a source first reads a whole list it then expands (e.g. enrollments × courses). */
export const REPORT_ROW_GUARD = 50_000;
