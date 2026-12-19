import { z } from 'zod';

/**
 * Shared import infrastructure (Admin §10.3; 7.3c, P-64). An admin uploads a CSV or Excel file for one import
 * target, maps the file's columns to the target's fields, reviews a preview with errors, warnings and duplicates,
 * then imports the valid rows and gets a summary. Each module registers its own targets and creates records
 * through its own rules, exactly as if they were entered one by one.
 */

export const IMPORT_LIMITS = { bytes: 2 * 1024 * 1024, rows: 2000, columns: 60, cell: 2000, previewRows: 300, history: 30 } as const;

export interface ImportFieldDef {
  key: string;
  label: string;
  required: boolean;
  /** How to write it, e.g. «با ویرگول جدا کنید». */
  hint: string;
  /** Header names that map to this field automatically (lower-cased, spaces folded). */
  aliases: string[];
  /** A sample value for the template file. */
  example: string;
}

export interface ImportTargetView {
  key: string;
  label: string;
  description: string;
  fields: ImportFieldDef[];
  /** Why this admin cannot use it (missing permission), or null. */
  locked: string | null;
}

export const IMPORT_STATUSES = ['mapping', 'preview', 'done', 'cancelled'] as const;
export type ImportStatus = (typeof IMPORT_STATUSES)[number];
export const IMPORT_STATUS_LABELS: Record<ImportStatus, string> = { mapping: 'نگاشت ستون‌ها', preview: 'پیش‌نمایش', done: 'وارد شد', cancelled: 'لغو شد' };

export const IMPORT_ROW_STATUSES = ['ok', 'warning', 'duplicate', 'error'] as const;
export type ImportRowStatus = (typeof IMPORT_ROW_STATUSES)[number];
export const IMPORT_ROW_STATUS_LABELS: Record<ImportRowStatus, string> = { ok: 'آماده', warning: 'آماده با هشدار', duplicate: 'تکراری، وارد نمی‌شود', error: 'خطا، وارد نمی‌شود' };

export interface ImportRowResult {
  /** Line in the file (the header is line 1). */
  line: number;
  status: ImportRowStatus;
  /** A short name for the row, e.g. the person's name. */
  label: string;
  messages: string[];
  /** After the import: created, or failed with the reason (a rule changed since the preview). */
  outcome?: 'created' | 'failed';
}

export interface ImportCounts { total: number; ok: number; warning: number; duplicate: number; error: number; created: number; failed: number }

export interface ImportJobRow {
  id: string;
  target: string;
  targetLabel: string;
  fileName: string;
  status: ImportStatus;
  counts: ImportCounts;
  actor: { id: string; name: string };
  createdAt: string;
  finishedAt: string | null;
}

export interface ImportJobView extends ImportJobRow {
  version: number;
  fields: ImportFieldDef[];
  headers: string[];
  /** First rows of the file, as read. */
  sample: string[][];
  /** field key → header index (null = not mapped). */
  mapping: Record<string, number | null>;
  /** Preview or final results, problem rows first, at most IMPORT_LIMITS.previewRows. */
  rows: ImportRowResult[];
  canCommit: boolean;
}

export interface DataCenterView {
  targets: ImportTargetView[];
  jobs: ImportJobRow[];
  /** The admin may export through the report builder (reports.view + reports.export). */
  canExport: boolean;
}

export const importUploadQuerySchema = z.object({
  target: z.string().regex(/^[a-z_]{2,40}$/),
  name: z.string().trim().min(1).max(200),
});

export const importMappingSchema = z.object({
  mapping: z.record(z.string().regex(/^[a-zA-Z_]{1,40}$/), z.number().int().min(0).max(IMPORT_LIMITS.columns).nullable()),
  version: z.number().int().min(1),
});

export const importCommitSchema = z.object({ version: z.number().int().min(1) });

const fold = (s: string) => s.replace(/[ي]/g, 'ی').replace(/[ك]/g, 'ک').replace(/[\u200c_\-\s]+/g, ' ').trim().toLowerCase();

/** Suggested mapping: a header equal to the field's label, key or one of its aliases. */
export function suggestMapping(fields: readonly ImportFieldDef[], headers: readonly string[]): Record<string, number | null> {
  const h = headers.map(fold);
  const used = new Set<number>();
  const out: Record<string, number | null> = {};
  for (const f of fields) {
    const names = [f.label, f.key, ...f.aliases].map(fold);
    const i = h.findIndex((x, idx) => !used.has(idx) && names.includes(x));
    out[f.key] = i >= 0 ? i : null;
    if (i >= 0) used.add(i);
  }
  return out;
}

/** Problems with a mapping before any row is read: required fields unmapped, one column used twice. */
export function mappingProblems(fields: readonly ImportFieldDef[], headers: readonly string[], mapping: Record<string, number | null>): string[] {
  const out: string[] = [];
  for (const f of fields) if (f.required && (mapping[f.key] === null || mapping[f.key] === undefined)) out.push(`ستون «${f.label}» الزامی است؛ یکی از ستون‌های فایل را به آن نسبت دهید.`);
  const seen = new Map<number, string>();
  for (const f of fields) {
    const i = mapping[f.key];
    if (i === null || i === undefined) continue;
    if (i >= headers.length) out.push(`ستون انتخاب‌شده برای «${f.label}» در فایل نیست.`);
    else if (seen.has(i)) out.push(`ستون «${headers[i]}» هم به «${seen.get(i)}» و هم به «${f.label}» نسبت داده شده است.`);
    else seen.set(i, f.label);
  }
  return out;
}

/** Splits a multi-value cell: Persian or Latin comma, semicolon or new line. */
export const splitList = (v: string) => v.split(/[,،;؛\n]+/).map((x) => x.trim()).filter(Boolean);

/** Persian and Arabic digits to Latin, for mobiles and numbers typed in Excel. */
export const latinDigits = (v: string) => v.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

/** CSV parsing (RFC 4180, BOM-aware, comma or semicolon); returns rows of trimmed cells. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, '');
  const firstLine = src.slice(0, src.search(/\r?\n|$/));
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += c;
      continue;
    }
    if (c === '"' && cell === '') quoted = true;
    else if (c === sep) {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.map((r) => r.map((x) => x.trim())).filter((r) => r.some((x) => x !== ''));
}
