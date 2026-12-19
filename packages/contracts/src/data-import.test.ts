import { describe, expect, it } from 'vitest';
import { latinDigits, mappingProblems, parseCsv, splitList, suggestMapping, type ImportFieldDef } from './data-import.js';

const fields: ImportFieldDef[] = [
  { key: 'fullName', label: 'نام و نام خانوادگی', required: true, hint: '', aliases: ['نام', 'name'], example: '' },
  { key: 'mobile', label: 'موبایل', required: true, hint: '', aliases: ['تلفن همراه', 'mobile'], example: '' },
  { key: 'email', label: 'ایمیل', required: false, hint: '', aliases: ['email'], example: '' },
];

describe('data import', () => {
  it('parses CSV with BOM, quotes, semicolons and blank lines', () => {
    expect(parseCsv('\uFEFFنام,موبایل\r\n"علی، رضایی",0912\r\n\r\n"a ""b""",2\n')).toEqual([['نام', 'موبایل'], ['علی، رضایی', '0912'], ['a "b"', '2']]);
    expect(parseCsv('a;b\n1;2')).toEqual([['a', 'b'], ['1', '2']]);
  });

  it('suggests a mapping from labels and aliases, each column once', () => {
    expect(suggestMapping(fields, ['Name', 'تلفن‌همراه', 'یادداشت'])).toEqual({ fullName: 0, mobile: 1, email: null });
  });

  it('reports unmapped required fields and a column used twice', () => {
    expect(mappingProblems(fields, ['a', 'b'], { fullName: 0, mobile: null, email: null })[0]).toContain('موبایل');
    expect(mappingProblems(fields, ['a', 'b'], { fullName: 0, mobile: 0, email: null })[0]).toContain('هم به');
    expect(mappingProblems(fields, ['a', 'b'], { fullName: 0, mobile: 1, email: 5 })[0]).toContain('در فایل نیست');
  });

  it('splits lists and converts digits', () => {
    expect(splitList('کوچ، منتور;شورا')).toEqual(['کوچ', 'منتور', 'شورا']);
    expect(latinDigits('۰۹۱۲٣')).toBe('09123');
  });
});
