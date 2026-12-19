import { describe, expect, it } from 'vitest';
import { applyReport, reportCsvCell, reportDefinitionProblems, reportDefinitionSchema, type ReportFieldDef, type BuilderRow } from './report-builder.js';

const fields: ReportFieldDef[] = [
  { key: 'name', label: 'شرکت', type: 'text' },
  { key: 'status', label: 'وضعیت', type: 'enum', options: [{ value: 'open', label: 'باز' }, { value: 'closed', label: 'بسته' }] },
  { key: 'total', label: 'مبلغ', type: 'money', sum: true },
  { key: 'at', label: 'تاریخ', type: 'date' },
  { key: 'paid', label: 'پرداخت‌شده', type: 'bool' },
];
const rows: BuilderRow[] = [
  { name: 'آلفا', status: 'open', total: 100_000, at: '2026-12-01T10:00:00Z', paid: true },
  { name: 'بتا كيميا', status: 'closed', total: 50_000, at: '2026-12-10T10:00:00Z', paid: false },
  { name: 'گاما', status: 'open', total: null, at: null, paid: false },
];
const def = (over: object = {}) => reportDefinitionSchema.parse({ source: 'x', columns: ['name', 'status', 'total'], ...over });

describe('report builder', () => {
  it('validates a definition against the source fields', () => {
    expect(reportDefinitionProblems(def(), fields)).toEqual([]);
    expect(reportDefinitionProblems(def({ columns: ['nope'] }), fields)).toHaveLength(1);
    expect(reportDefinitionProblems(def({ filters: [{ field: 'status', op: 'contains', value: 'x' }] }), fields)[0]).toContain('شرط');
    expect(reportDefinitionProblems(def({ filters: [{ field: 'status', op: 'in', values: ['bad'] }] }), fields)[0]).toContain('نامعتبر');
    expect(reportDefinitionProblems(def({ filters: [{ field: 'at', op: 'gte', value: '1405-01-01x' }] }), fields)[0]).toContain('تاریخ');
    expect(reportDefinitionProblems(def({ filters: [{ field: 'total', op: 'gte' }] }), fields)[0]).toContain('مقدار');
  });

  it('combines filters with all or any', () => {
    const filters = [{ field: 'status', op: 'in', values: ['open'] }, { field: 'paid', op: 'eq', value: 'false' }];
    expect(applyReport(rows, fields, def({ filters })).map((r) => r.name)).toEqual(['گاما']);
    expect(applyReport(rows, fields, def({ filters, match: 'any' })).map((r) => r.name)).toEqual(['آلفا', 'بتا كيميا', 'گاما']);
  });

  it('compares money in Toman and dates as Tehran days', () => {
    expect(applyReport(rows, fields, def({ filters: [{ field: 'total', op: 'gte', value: '6000' }] })).map((r) => r.name)).toEqual(['آلفا']);
    expect(applyReport(rows, fields, def({ filters: [{ field: 'at', op: 'lte', value: '2026-12-05' }] })).map((r) => r.name)).toEqual(['آلفا']);
    expect(applyReport(rows, fields, def({ filters: [{ field: 'at', op: 'empty' }] })).map((r) => r.name)).toEqual(['گاما']);
  });

  it('searches the chosen columns with Arabic letters folded', () => {
    expect(applyReport(rows, fields, def({ q: 'کیمیا' })).map((r) => r.name)).toEqual(['بتا كيميا']);
    expect(applyReport(rows, fields, def({ q: 'بسته' })).map((r) => r.name)).toEqual(['بتا كيميا']);
  });

  it('sorts with empty values last in both directions', () => {
    expect(applyReport(rows, fields, def({ sort: { field: 'total', dir: 'asc' } })).map((r) => r.name)).toEqual(['بتا كيميا', 'آلفا', 'گاما']);
    expect(applyReport(rows, fields, def({ sort: { field: 'total', dir: 'desc' } })).map((r) => r.name)).toEqual(['آلفا', 'بتا كيميا', 'گاما']);
    expect(applyReport(rows, fields, def({ sort: { field: 'status', dir: 'asc' } })).map((r) => r.status)).toEqual(['open', 'open', 'closed']);
  });

  it('writes CSV cells as IRR, Jalali dates and labels', () => {
    expect(reportCsvCell(fields[2]!, 100_000)).toBe(100_000);
    expect(reportCsvCell(fields[3]!, '2026-12-01T10:00:00Z')).toBe('1405/09/10');
    expect(reportCsvCell(fields[1]!, 'closed')).toBe('بسته');
    expect(reportCsvCell(fields[4]!, true)).toBe('بله');
  });
});
