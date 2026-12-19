import ExcelJS from 'exceljs';
import { IMPORT_LIMITS, parseCsv } from '@radar/contracts';

const XLSX_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04]);

/** Reads the first sheet of an .xlsx file, or a CSV (UTF-8) file, into rows of trimmed text (P-64). */
export async function readTable(name: string, body: Buffer): Promise<string[][]> {
  const isXlsx = body.subarray(0, 4).equals(XLSX_MAGIC);
  if (/\.xls$/i.test(name) && !isXlsx) throw new Error('فایل‌های قدیمی ‎.xls‎ پشتیبانی نمی‌شوند؛ آن را در اکسل با قالب ‎.xlsx‎ یا CSV ذخیره کنید.');
  if (isXlsx) {
    const wb = new ExcelJS.Workbook();
    try {
      await wb.xlsx.load(body as unknown as ArrayBuffer);
    } catch {
      throw new Error('فایل اکسل خوانا نیست.');
    }
    const ws = wb.worksheets[0];
    if (!ws) return [];
    const rows: string[][] = [];
    ws.eachRow({ includeEmpty: false }, (row) => {
      if (rows.length > IMPORT_LIMITS.rows + 1) return;
      const cells: string[] = [];
      const n = Math.min(row.cellCount, IMPORT_LIMITS.columns);
      for (let c = 1; c <= n; c++) cells.push(String(row.getCell(c).text ?? '').trim());
      if (cells.some((x) => x)) rows.push(cells);
    });
    return rows;
  }
  if (/\.(xlsx|xlsm)$/i.test(name)) throw new Error('فایل اکسل خوانا نیست.');
  const text = body.toString('utf8');
  if (text.includes('\uFFFD')) throw new Error('فایل CSV باید با کدگذاری UTF-8 ذخیره شده باشد (در اکسل: «CSV UTF-8»).');
  return parseCsv(text);
}

/** An .xlsx file with one right-to-left sheet: bold header, frozen first row, sensible widths. */
export async function writeXlsx(sheet: string, header: string[], rows: (string | number | null)[][], numeric: boolean[] = []): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'RADAR';
  const ws = wb.addWorksheet(sheet.slice(0, 31), { views: [{ rightToLeft: true, state: 'frozen', ySplit: 1 }] });
  ws.addRow(header).font = { bold: true };
  for (const r of rows) ws.addRow(r.map((v) => (v === null ? '' : v)));
  header.forEach((h, i) => {
    const col = ws.getColumn(i + 1);
    const longest = Math.max(h.length, ...rows.slice(0, 500).map((r) => String(r[i] ?? '').length));
    col.width = Math.min(60, Math.max(10, longest + 2));
    if (numeric[i]) col.numFmt = '#,##0';
  });
  return Buffer.from(await wb.xlsx.writeBuffer());
}
