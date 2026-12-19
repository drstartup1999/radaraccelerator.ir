import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import {
  IMPORT_LIMITS,
  mappingProblems,
  PERMISSION_AREAS,
  suggestMapping,
  toCsv,
  type AdminPermission,
  type DataCenterView,
  type ImportCounts,
  type ImportJobRow,
  type ImportJobView,
  type ImportRowResult,
  type ImportStatus,
  type ImportTargetView,
} from '@radar/contracts';
import type { ImportJob } from '@radar/db';
import { PrismaService } from '../../core/prisma.service.js';
import { AccessService } from '../access/access.service.js';
import { AuditService } from '../audit/audit.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';
import { errorMessage, ImportTargetRegistry, type ImportTarget } from './import-targets.js';
import { readTable } from './spreadsheet.js';

interface Actor { id: string; ip: string | null }

const STALE = 'این ورود داده در این فاصله تغییر کرده است. صفحه را تازه کنید.';
const ZERO: ImportCounts = { total: 0, ok: 0, warning: 0, duplicate: 0, error: 0, created: 0, failed: 0 };
const RANK: Record<string, number> = { error: 0, duplicate: 1, warning: 2, ok: 3 };

function permLabel(p: AdminPermission): string {
  for (const a of PERMISSION_AREAS) {
    for (const l of Object.values(a.levels)) if (l?.permission === p) return `${a.label} — ${l.label}`;
    for (const x of a.extra ?? []) if (x.permission === p) return `${a.label} — ${x.label}`;
  }
  return p;
}

/**
 * Data import (Admin §10.3; 7.3c, P-64): upload → column mapping → preview (errors, warnings, duplicates) → import
 * of the valid rows → summary. Needs system.manage plus the target's own permission. Rows are created one by one
 * through the owning module, so every record gets its normal audit entry; the import itself is audited too.
 */
@Injectable()
export class DataImportService {
  constructor(
    private readonly registry: ImportTargetRegistry,
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
    private readonly users: UserDirectoryService,
  ) {}

  private async perms(userId: string): Promise<Set<AdminPermission>> {
    return new Set((await this.access.me(userId)).adminPermissions);
  }

  private targetView(t: ImportTarget, perms: Set<AdminPermission>): ImportTargetView {
    const missing = (['system.manage', t.permission] as AdminPermission[]).filter((p) => !perms.has(p));
    return { key: t.key, label: t.label, description: t.description, fields: t.fields, locked: missing.length ? `ورود این داده مجوز ${missing.map((p) => `«${permLabel(p)}»`).join(' و ')} می‌خواهد.` : null };
  }

  private async usable(userId: string, key: string): Promise<ImportTarget> {
    const t = this.registry.get(key);
    if (!t) throw new NotFoundException('این نوع داده برای ورود تعریف نشده است.');
    const v = this.targetView(t, await this.perms(userId));
    if (v.locked) throw new ForbiddenException(v.locked);
    return t;
  }

  private async rows(jobs: ImportJob[]): Promise<ImportJobRow[]> {
    const people = await this.users.basics([...new Set(jobs.map((j) => j.actorId))]);
    return jobs.map((j) => ({
      id: j.id,
      target: j.target,
      targetLabel: this.registry.get(j.target)?.label ?? j.target,
      fileName: j.fileName,
      status: j.status as ImportStatus,
      counts: { ...ZERO, ...(j.counts as Partial<ImportCounts>) },
      actor: { id: j.actorId, name: people.get(j.actorId)?.fullName ?? 'کاربر حذف‌شده' },
      createdAt: j.createdAt.toISOString(),
      finishedAt: j.finishedAt?.toISOString() ?? null,
    }));
  }

  async center(userId: string): Promise<DataCenterView> {
    const perms = await this.perms(userId);
    if (!perms.has('system.manage') && !(perms.has('reports.view') && perms.has('reports.export'))) throw new ForbiddenException('ورود و خروج داده مجوز «مدیریت سیستم» یا «گزارش‌ها — خروجی گرفتن» می‌خواهد.');
    const jobs = perms.has('system.manage') ? await this.prisma.client.importJob.findMany({ orderBy: { createdAt: 'desc' }, take: IMPORT_LIMITS.history }) : [];
    return {
      targets: this.registry.list().map((t) => this.targetView(t, perms)),
      jobs: await this.rows(jobs),
      canExport: perms.has('reports.view') && perms.has('reports.export'),
    };
  }

  private async job(userId: string, id: string): Promise<{ job: ImportJob; target: ImportTarget }> {
    const job = await this.prisma.client.importJob.findUnique({ where: { id } });
    if (!job) throw new NotFoundException('این ورود داده پیدا نشد.');
    return { job, target: await this.usable(userId, job.target) };
  }

  private async view(job: ImportJob, target: ImportTarget): Promise<ImportJobView> {
    const [row] = await this.rows([job]);
    const results = (job.results as unknown as ImportRowResult[]).slice().sort((a, b) => RANK[a.status]! - RANK[b.status]! || a.line - b.line);
    const data = job.rows as string[][];
    return {
      ...row!,
      version: job.version,
      fields: target.fields,
      headers: job.headers as string[],
      sample: data.slice(0, 5),
      mapping: job.mapping as Record<string, number | null>,
      rows: results.slice(0, IMPORT_LIMITS.previewRows),
      canCommit: job.status === 'preview' && results.some((r) => r.status === 'ok' || r.status === 'warning'),
    };
  }

  async detail(userId: string, id: string): Promise<ImportJobView> {
    const { job, target } = await this.job(userId, id);
    return this.view(job, target);
  }

  async upload(actor: Actor, key: string, name: string, body: Buffer): Promise<ImportJobView> {
    const target = await this.usable(actor.id, key);
    if (!Buffer.isBuffer(body) || !body.length) throw new BadRequestException({ statusCode: 400, message: 'فایل خالی است.' });
    if (body.length > IMPORT_LIMITS.bytes) throw new BadRequestException({ statusCode: 400, message: 'فایل حداکثر ۲ مگابایت است.' });
    if (!/\.(csv|xlsx|xls|txt)$/i.test(name)) throw new BadRequestException({ statusCode: 400, message: 'فقط فایل CSV یا اکسل (‎.xlsx‎).' });
    let table: string[][];
    try {
      table = await readTable(name, body);
    } catch (e) {
      throw new BadRequestException({ statusCode: 400, message: errorMessage(e) });
    }
    if (table.length < 2) throw new BadRequestException({ statusCode: 400, message: 'فایل باید یک ردیف عنوان ستون و دست‌کم یک ردیف داده داشته باشد.' });
    if (table.length - 1 > IMPORT_LIMITS.rows) throw new BadRequestException({ statusCode: 400, message: `هر بار حداکثر ${IMPORT_LIMITS.rows.toLocaleString('fa-IR')} ردیف؛ فایل را چند تکه کنید.` });
    const width = Math.min(IMPORT_LIMITS.columns, Math.max(...table.map((r) => r.length)));
    const headers = Array.from({ length: width }, (_, i) => table[0]![i]?.trim() || `ستون ${(i + 1).toLocaleString('fa-IR')}`);
    const rows = table.slice(1).map((r) => Array.from({ length: width }, (_, i) => (r[i] ?? '').slice(0, IMPORT_LIMITS.cell)));
    const job = await this.prisma.client.importJob.create({
      data: {
        target: key,
        fileName: name.slice(0, 200),
        fileHash: createHash('sha256').update(body).digest('hex'),
        headers,
        rows,
        mapping: suggestMapping(target.fields, headers),
        counts: { ...ZERO, total: rows.length },
        actorId: actor.id,
      },
    });
    await this.audit.record({ actorId: actor.id, action: 'import.uploaded', entityType: 'import_job', entityId: job.id, ip: actor.ip, data: { target: key, fileName: job.fileName, rows: rows.length, fileHash: job.fileHash } });
    return this.view(job, target);
  }

  private values(job: ImportJob, target: ImportTarget, mapping: Record<string, number | null>): Record<string, string>[] {
    return (job.rows as string[][]).map((r) => Object.fromEntries(target.fields.map((f) => [f.key, mapping[f.key] === null || mapping[f.key] === undefined ? '' : (r[mapping[f.key]!] ?? '').trim()])));
  }

  /** Saves the mapping and checks every row: the preview. */
  async map(actor: Actor, id: string, input: { mapping: Record<string, number | null>; version: number }): Promise<ImportJobView> {
    const { job, target } = await this.job(actor.id, id);
    if (job.status !== 'mapping' && job.status !== 'preview') throw new ConflictException({ message: 'این ورود داده تمام شده است.' });
    const mapping = Object.fromEntries(target.fields.map((f) => [f.key, input.mapping[f.key] ?? null]));
    const problems = mappingProblems(target.fields, job.headers as string[], mapping);
    if (problems.length) throw new BadRequestException({ statusCode: 400, message: problems[0], problems });
    const checks = await target.check(this.values(job, target, mapping));
    const results: ImportRowResult[] = checks.map((c, i) => ({ line: i + 2, ...c }));
    const counts: ImportCounts = { ...ZERO, total: results.length };
    for (const r of results) counts[r.status]++;
    const done = await this.prisma.client.importJob.updateMany({ where: { id, version: input.version }, data: { mapping, results: results as object[], counts: counts as object, status: 'preview', version: { increment: 1 } } });
    if (!done.count) throw new ConflictException({ message: STALE });
    return this.view((await this.prisma.client.importJob.findUnique({ where: { id } }))!, target);
  }

  /** Imports the rows the preview marked ready; rows are checked again first, since data may have changed. */
  async commit(actor: Actor, id: string, version: number): Promise<ImportJobView> {
    const { job, target } = await this.job(actor.id, id);
    if (job.status !== 'preview') throw new ConflictException({ message: 'اول پیش‌نمایش را ببینید.' });
    const claimed = await this.prisma.client.importJob.updateMany({ where: { id, version, status: 'preview' }, data: { status: 'done', version: { increment: 1 } } });
    if (!claimed.count) throw new ConflictException({ message: STALE });
    const mapping = job.mapping as Record<string, number | null>;
    const values = this.values(job, target, mapping);
    const fresh = await target.check(values);
    const results: ImportRowResult[] = fresh.map((c, i) => ({ line: i + 2, ...c }));
    const counts: ImportCounts = { ...ZERO, total: results.length };
    for (const r of results) {
      counts[r.status]++;
      if (r.status !== 'ok' && r.status !== 'warning') continue;
      try {
        await target.create(actor, values[r.line - 2]!);
        r.outcome = 'created';
        counts.created++;
      } catch (e) {
        r.outcome = 'failed';
        r.messages = [...r.messages, errorMessage(e)];
        counts.failed++;
      }
    }
    const after = await this.prisma.client.importJob.update({ where: { id }, data: { results: results as object[], counts: counts as object, finishedAt: new Date(), version: { increment: 1 } } });
    await this.audit.record({ actorId: actor.id, action: 'import.completed', entityType: 'import_job', entityId: id, ip: actor.ip, data: { target: job.target, fileName: job.fileName, counts } });
    return this.view(after, target);
  }

  async cancel(actor: Actor, id: string, version: number): Promise<ImportJobView> {
    const { job, target } = await this.job(actor.id, id);
    if (job.status === 'done' || job.status === 'cancelled') throw new ConflictException({ message: 'این ورود داده تمام شده است.' });
    const done = await this.prisma.client.importJob.updateMany({ where: { id, version }, data: { status: 'cancelled', finishedAt: new Date(), version: { increment: 1 } } });
    if (!done.count) throw new ConflictException({ message: STALE });
    await this.audit.record({ actorId: actor.id, action: 'import.cancelled', entityType: 'import_job', entityId: id, ip: actor.ip, data: { target: job.target, fileName: job.fileName } });
    return this.view((await this.prisma.client.importJob.findUnique({ where: { id } }))!, target);
  }

  /** The rows that were not imported, with the reasons, as a CSV the admin can fix and upload again. */
  async problemsCsv(userId: string, id: string): Promise<{ filename: string; body: string }> {
    const { job, target } = await this.job(userId, id);
    const results = job.results as unknown as ImportRowResult[];
    const data = job.rows as string[][];
    const bad = results.filter((r) => r.status === 'error' || r.status === 'duplicate' || r.outcome === 'failed');
    const body = toCsv([...(job.headers as string[]), 'ردیف در فایل', 'دلیل'], bad.map((r) => [...data[r.line - 2]!, r.line, r.messages.join(' | ')]));
    return { filename: `radar-import-${target.key}-problems.csv`, body };
  }

  /** A CSV template: the target's field labels as headers and one example row. */
  async template(userId: string, key: string): Promise<{ filename: string; body: string }> {
    const t = await this.usable(userId, key);
    return { filename: `radar-import-${t.key}-template.csv`, body: toCsv(t.fields.map((f) => f.label), [t.fields.map((f) => f.example)]) };
  }
}
