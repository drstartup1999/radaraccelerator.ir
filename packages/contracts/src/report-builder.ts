import { z } from 'zod';
import { LIFECYCLE_POSITION_LABEL } from './access.js';
import { tehranYmd, YMD, ymdToJalali } from './jalali.js';

/**
 * Report builder (Admin §10.1; 7.3b, P-63). An admin picks a data source, the columns, any number of filters
 * (all must match, or any may), a sort and a search, and gets a table that can be saved and exported. Each module
 * publishes its own sources (its own tables, plus other modules' public services for names), so the builder never
 * reads another module's tables. Every source names the admin permission it needs on top of reports.view.
 */

/** Lifecycle positions as report values: the four the workspaces gate on, plus the two ends that leave a program. */
export const POSITION_REPORT_LABELS = { ...LIFECYCLE_POSITION_LABEL, rejected: 'پذیرفته نشد', withdrawn: 'انصراف داد' } as const;

export const REPORT_FIELD_TYPES = ['text', 'number', 'money', 'date', 'enum', 'bool'] as const;
export type ReportFieldType = (typeof REPORT_FIELD_TYPES)[number];

export interface ReportFieldDef {
  key: string;
  label: string;
  type: ReportFieldType;
  /** enum: the values and their labels, in display order. */
  options?: { value: string; label: string }[];
  /** number/money: the result shows the column's sum over every matching row. */
  sum?: boolean;
}

/** One cell: text, number (money in IRR), boolean, an ISO instant for dates, or empty. */
export type BuilderCell = string | number | boolean | null;
export type BuilderRow = Record<string, BuilderCell>;

export const REPORT_FILTER_OPS = ['contains', 'notContains', 'eq', 'neq', 'gte', 'lte', 'in', 'notIn', 'empty', 'notEmpty'] as const;
export type ReportFilterOp = (typeof REPORT_FILTER_OPS)[number];

/** Which operators each kind of field offers, in menu order. */
export const REPORT_OPS_BY_TYPE: Record<ReportFieldType, ReportFilterOp[]> = {
  text: ['contains', 'notContains', 'eq', 'empty', 'notEmpty'],
  number: ['eq', 'gte', 'lte', 'empty', 'notEmpty'],
  money: ['eq', 'gte', 'lte', 'empty', 'notEmpty'],
  date: ['eq', 'gte', 'lte', 'empty', 'notEmpty'],
  enum: ['in', 'notIn'],
  bool: ['eq'],
};

export function reportOpLabel(type: ReportFieldType, op: ReportFilterOp): string {
  if (type === 'date') return { eq: 'در تاریخ', gte: 'از تاریخ', lte: 'تا تاریخ', empty: 'خالی', notEmpty: 'دارای مقدار' }[op as 'eq'] ?? op;
  if (type === 'bool') return 'هست';
  return {
    contains: 'شامل',
    notContains: 'شامل نباشد',
    eq: type === 'text' ? 'دقیقاً برابر' : 'برابر',
    neq: 'برابر نباشد',
    gte: 'دست‌کم',
    lte: 'حداکثر',
    in: 'یکی از',
    notIn: 'هیچ‌کدام از',
    empty: 'خالی',
    notEmpty: 'دارای مقدار',
  }[op];
}

/** Operators that need no value. */
export const reportOpNeedsValue = (op: ReportFilterOp) => op !== 'empty' && op !== 'notEmpty';

export const REPORT_LIMITS = { columns: 30, filters: 15, values: 50, q: 100, name: 120, saved: 100 } as const;
export const REPORT_PAGE_SIZE = 50;
/** Rows a source loads at most; a larger result asks for narrower filters (and says so). */
export const REPORT_MAX_ROWS = 20_000;

const key = z.string().trim().min(1).max(60).regex(/^[a-zA-Z][a-zA-Z0-9_]*$/);

export const reportFilterSchema = z.object({
  field: key,
  op: z.enum(REPORT_FILTER_OPS),
  value: z.string().trim().max(200).optional(),
  values: z.array(z.string().trim().min(1).max(80)).max(REPORT_LIMITS.values).optional(),
});
export type ReportFilter = z.output<typeof reportFilterSchema>;

export const reportDefinitionSchema = z.object({
  source: key,
  columns: z.array(key).min(1, 'دست‌کم یک ستون انتخاب کنید.').max(REPORT_LIMITS.columns, `حداکثر ${REPORT_LIMITS.columns} ستون.`),
  filters: z.array(reportFilterSchema).max(REPORT_LIMITS.filters, `حداکثر ${REPORT_LIMITS.filters} فیلتر.`).default([]),
  match: z.enum(['all', 'any']).default('all'),
  sort: z.object({ field: key, dir: z.enum(['asc', 'desc']) }).nullable().default(null),
  q: z.string().trim().max(REPORT_LIMITS.q).default(''),
});
export type ReportDefinition = z.output<typeof reportDefinitionSchema>;

/** GET query: the definition travels as JSON in `r`, so any report is a shareable address. */
export const reportRunQuerySchema = z.object({
  r: z.string().min(2).max(8000),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
});

export const savedReportSchema = z.object({
  name: z.string().trim().min(2, 'نام گزارش را بنویسید.').max(REPORT_LIMITS.name),
  description: z.string().trim().max(400).default(''),
  /** Shared: every admin with reports.view (and the source's permission) can open it. */
  shared: z.boolean().default(false),
  definition: reportDefinitionSchema,
});
export type SavedReportInput = z.output<typeof savedReportSchema>;
export const savedReportUpdateSchema = savedReportSchema.extend({ version: z.number().int().min(1) });

/** Checks a definition against its source's fields; returns a Persian message per problem (empty = valid). */
export function reportDefinitionProblems(def: ReportDefinition, fields: readonly ReportFieldDef[]): string[] {
  const byKey = new Map(fields.map((f) => [f.key, f]));
  const out: string[] = [];
  for (const c of def.columns) if (!byKey.has(c)) out.push(`ستون «${c}» در این منبع نیست.`);
  if (new Set(def.columns).size !== def.columns.length) out.push('یک ستون دو بار انتخاب شده است.');
  if (def.sort && !byKey.has(def.sort.field)) out.push('ستون مرتب‌سازی در این منبع نیست.');
  def.filters.forEach((f, i) => {
    const field = byKey.get(f.field);
    const n = i + 1;
    if (!field) return void out.push(`فیلتر ${n}: ستون در این منبع نیست.`);
    if (!REPORT_OPS_BY_TYPE[field.type].includes(f.op)) return void out.push(`فیلتر ${n}: این شرط برای «${field.label}» نیست.`);
    if (!reportOpNeedsValue(f.op)) return;
    if (f.op === 'in' || f.op === 'notIn') {
      if (!f.values?.length) return void out.push(`فیلتر ${n}: دست‌کم یک گزینه برای «${field.label}» انتخاب کنید.`);
      const allowed = new Set(field.options?.map((o) => o.value));
      if (f.values.some((v) => !allowed.has(v))) out.push(`فیلتر ${n}: گزینه‌ی نامعتبر برای «${field.label}».`);
      return;
    }
    const v = f.value ?? '';
    if (!v) return void out.push(`فیلتر ${n}: مقدار «${field.label}» را بنویسید.`);
    if (field.type === 'date' && !YMD.test(v)) out.push(`فیلتر ${n}: تاریخ نامعتبر است.`);
    if ((field.type === 'number' || field.type === 'money') && !Number.isFinite(Number(v))) out.push(`فیلتر ${n}: «${field.label}» باید عدد باشد.`);
    if (field.type === 'bool' && v !== 'true' && v !== 'false') out.push(`فیلتر ${n}: مقدار نامعتبر است.`);
  });
  return out;
}

const empty = (v: BuilderCell) => v === null || v === '';
const norm = (s: string) => s.replace(/[ي]/g, 'ی').replace(/[ك]/g, 'ک').replace(/\u200c/g, ' ').toLowerCase();

/** Text of a cell as searched and shown (money in Toman, dates as Jalali YMD with Persian month numbers). */
export function reportCellText(field: ReportFieldDef, v: BuilderCell): string {
  if (v === null || v === '') return '';
  switch (field.type) {
    case 'enum':
      return field.options?.find((o) => o.value === v)?.label ?? String(v);
    case 'bool':
      return v ? 'بله' : 'خیر';
    case 'money':
      return `${new Intl.NumberFormat('fa-IR').format(Math.round(Number(v) / 10))} تومان`;
    case 'number':
      return new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 }).format(Number(v));
    case 'date':
      return new Intl.DateTimeFormat('fa-IR-u-ca-persian', { timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(String(v)));
    default:
      return String(v);
  }
}

function matches(field: ReportFieldDef, f: ReportFilter, v: BuilderCell): boolean {
  if (f.op === 'empty') return empty(v);
  if (f.op === 'notEmpty') return !empty(v);
  if (f.op === 'in') return !empty(v) && (f.values ?? []).includes(String(v));
  if (f.op === 'notIn') return empty(v) || !(f.values ?? []).includes(String(v));
  const want = f.value ?? '';
  if (field.type === 'bool') return (v === true) === (want === 'true');
  if (empty(v)) return f.op === 'notContains' || f.op === 'neq';
  if (field.type === 'text' || field.type === 'enum') {
    const s = norm(String(v));
    const w = norm(want);
    if (f.op === 'contains') return s.includes(w);
    if (f.op === 'notContains') return !s.includes(w);
    if (f.op === 'eq') return s === w;
    if (f.op === 'neq') return s !== w;
    return false;
  }
  let a: number | string;
  let b: number | string;
  if (field.type === 'date') {
    a = tehranYmd(new Date(String(v)));
    b = want;
  } else {
    a = Number(v);
    // Money filters are typed in Toman; cells are IRR.
    b = field.type === 'money' ? Number(want) * 10 : Number(want);
  }
  if (f.op === 'eq') return a === b;
  if (f.op === 'neq') return a !== b;
  if (f.op === 'gte') return a >= b;
  if (f.op === 'lte') return a <= b;
  return false;
}

function compare(field: ReportFieldDef | undefined, a: BuilderCell, b: BuilderCell): number {
  // Empty values always go last, whatever the direction.
  if (empty(a) || empty(b)) return empty(a) === empty(b) ? 0 : empty(a) ? 1 : -1;
  if (!field) return 0;
  if (field.type === 'number' || field.type === 'money') return Number(a) - Number(b);
  if (field.type === 'bool') return Number(a) - Number(b);
  if (field.type === 'date') return Date.parse(String(a)) - Date.parse(String(b));
  if (field.type === 'enum') {
    const order = field.options?.map((o) => o.value) ?? [];
    return order.indexOf(String(a)) - order.indexOf(String(b));
  }
  return String(a).localeCompare(String(b), 'fa');
}

/** Filters, searches (over the chosen columns, as shown) and sorts rows; pure, so the API and tests share it. */
export function applyReport(rows: readonly BuilderRow[], fields: readonly ReportFieldDef[], def: ReportDefinition): BuilderRow[] {
  const byKey = new Map(fields.map((f) => [f.key, f]));
  const active = def.filters.filter((f) => byKey.has(f.field));
  let out = rows.filter((r) => {
    if (!active.length) return true;
    const hit = (f: ReportFilter) => matches(byKey.get(f.field)!, f, r[f.field] ?? null);
    return def.match === 'any' ? active.some(hit) : active.every(hit);
  });
  const q = norm(def.q.trim());
  if (q) {
    const cols = def.columns.map((c) => byKey.get(c)).filter((f): f is ReportFieldDef => !!f);
    out = out.filter((r) => cols.some((f) => norm(reportCellText(f, r[f.key] ?? null)).includes(q) || norm(String(r[f.key] ?? '')).includes(q)));
  }
  if (def.sort) {
    const field = byKey.get(def.sort.field);
    const dir = def.sort.dir === 'desc' ? -1 : 1;
    const k = def.sort.field;
    out = out
      .map((r, i) => ({ r, i }))
      .sort((x, y) => {
        const a = x.r[k] ?? null;
        const b = y.r[k] ?? null;
        if (empty(a) || empty(b)) return compare(field, a, b) || x.i - y.i;
        return dir * compare(field, a, b) || x.i - y.i;
      })
      .map((x) => x.r);
  }
  return out;
}

/** A CSV cell: money stays IRR (the header says so), dates are Jalali YYYY/MM/DD, enums and booleans as labels. */
export function reportCsvCell(field: ReportFieldDef, v: BuilderCell): string | number | null {
  if (v === null || v === '') return null;
  if (field.type === 'money' || field.type === 'number') return Number(v);
  if (field.type === 'date') {
    const ymd = tehranYmd(new Date(String(v)));
    return jalaliSlash(ymd);
  }
  return reportCellText(field, v);
}
export const reportCsvHeader = (field: ReportFieldDef) => (field.type === 'money' ? `${field.label} (ریال)` : field.label);

function jalaliSlash(ymd: string): string {
  const j = ymdToJalali(ymd);
  return `${j.jy}/${String(j.jm).padStart(2, '0')}/${String(j.jd).padStart(2, '0')}`;
}

// ─── Views ───────────────────────────────────────────────────────────────────

export interface ReportSourceView {
  key: string;
  label: string;
  description: string;
  /** Module section, for grouping in the picker. */
  group: string;
  fields: ReportFieldDef[];
  defaultColumns: string[];
  defaultSort: { field: string; dir: 'asc' | 'desc' } | null;
  /** The admin lacks the source's permission: shown locked with the reason. */
  locked: string | null;
  /** Export needs reports.export (and for finance, finance.export). */
  canExport: boolean;
}

export interface SavedReportRow {
  id: string;
  name: string;
  description: string;
  shared: boolean;
  source: string;
  sourceLabel: string;
  owner: { id: string; name: string };
  mine: boolean;
  /** The admin can open it (has the source's permission). */
  available: boolean;
  definition: ReportDefinition;
  version: number;
  updatedAt: string;
}

export interface ReportBuilderHome {
  sources: ReportSourceView[];
  saved: SavedReportRow[];
}

export interface ReportResult {
  definition: ReportDefinition;
  source: ReportSourceView;
  columns: ReportFieldDef[];
  rows: BuilderCell[][];
  total: number;
  /** Rows before filters and search. */
  scanned: number;
  /** The source held more than REPORT_MAX_ROWS rows; only the newest were read. */
  truncated: boolean;
  page: number;
  pageSize: number;
  /** Sums of the chosen columns marked `sum`, over every matching row (not only this page). */
  totals: Record<string, number>;
}
