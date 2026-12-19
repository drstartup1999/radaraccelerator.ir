import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { access, mkdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ConflictException, Inject, Injectable, Logger, NotFoundException, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { tehranDayStart, tehranYmd, type BackupCenterView, type BackupKind, type BackupRunView, type BackupSettings, type BackupStatus, type RestoreRunView, type RestoreStatus } from '@radar/contracts';
import type { Prisma } from '@radar/db';
import { APP_CONFIG, type AppConfig } from '../../core/config.js';
import { PrismaService } from '../../core/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { FilesService } from '../files/files.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';

export type Actor = { id: string; ip: string | null };
type Run = Prisma.BackupRunGetPayload<object>;

/** Tables of this module: never dumped, never restored, so the record of backups and restores survives a restore. */
const OWN_TABLES = ['backup_runs', 'restore_runs', 'backup_settings'] as const;
/**
 * Kept as they are on restore: the activity history is append-only, so the live table already holds everything the
 * backup had, plus the record of what happened since (including this restore).
 */
const KEEP_ON_RESTORE = /\baudit_logs\b|audit_logs_append_only|audit_logs_no_/;
const DEFAULTS: BackupSettings = { enabled: true, hour: 3, keep: 14 };
const HOUR = 3_600_000;
const BUSY = 'یک پشتیبان‌گیری یا بازیابی دیگر در جریان است. چند دقیقه بعد دوباره تلاش کنید.';

/** Connection details for pg_dump / pg_restore, passed by environment so the password never shows in a process list. */
function pgEnv(url: string): NodeJS.ProcessEnv {
  const u = new URL(url);
  const sslmode = u.searchParams.get('sslmode');
  return {
    PGHOST: u.hostname,
    PGPORT: u.port || '5432',
    PGUSER: decodeURIComponent(u.username),
    PGPASSWORD: decodeURIComponent(u.password),
    PGDATABASE: decodeURIComponent(u.pathname.slice(1)),
    ...(sslmode ? { PGSSLMODE: sslmode } : {}),
  };
}

function exec(cmd: string, args: string[], env: NodeJS.ProcessEnv): Promise<string> {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { env: { PATH: process.env.PATH, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    p.stdout.on('data', (d: Buffer) => (out += d.toString()));
    p.stderr.on('data', (d: Buffer) => (err += d.toString()));
    p.on('error', (e) => reject(new Error(`${cmd}: ${e.message}`)));
    p.on('close', (code) => (code === 0 ? resolve(out) : reject(new Error(`${cmd} exited with ${code}: ${err.trim().slice(0, 600)}`))));
  });
}

function sha256(file: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const h = createHash('sha256');
    createReadStream(file).on('data', (d) => h.update(d)).on('end', () => resolve(h.digest('hex'))).on('error', reject);
  });
}

/** Public service of the backup module (Admin §10.4; 7.3e, P-67). Single API instance assumed (one lock in memory). */
@Injectable()
export class BackupService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger('Backup');
  private readonly root: string;
  private busy: 'backup' | 'restore' | null = null;
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly files: FilesService,
    private readonly users: UserDirectoryService,
    private readonly audit: AuditService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {
    this.root = path.resolve(config.backup.dir);
  }

  /** True while a restore replaces the database: every other request is refused (see MaintenanceMiddleware). */
  get restoring() {
    return this.busy === 'restore';
  }

  async onModuleInit() {
    // A run that was going when the process stopped did not finish.
    await this.prisma.client.backupRun.updateMany({ where: { status: 'running' }, data: { status: 'failed', finishedAt: new Date(), error: 'با توقف برنامه نیمه‌کاره ماند.' } });
    await this.prisma.client.restoreRun.updateMany({ where: { status: 'running' }, data: { status: 'failed', finishedAt: new Date(), error: 'با توقف برنامه نیمه‌کاره ماند.' } });
    if (this.config.backup.scheduler) {
      this.timer = setInterval(() => void this.tick().catch((e) => this.log.error(e)), 10 * 60_000);
      this.timer.unref();
    }
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  // ─── Settings and schedule ─────────────────────────────────────────────────

  async settings(): Promise<BackupSettings> {
    const s = await this.prisma.client.backupSettings.findUnique({ where: { id: 1 } });
    return s ? { enabled: s.enabled, hour: s.hour, keep: s.keep } : DEFAULTS;
  }

  async saveSettings(actor: Actor, input: BackupSettings): Promise<BackupCenterView> {
    const before = await this.settings();
    await this.prisma.client.backupSettings.upsert({ where: { id: 1 }, create: { id: 1, ...input }, update: input });
    await this.audit.record({ actorId: actor.id, action: 'backup.settings_updated', entityType: 'backup_settings', ip: actor.ip, data: { before, after: input } });
    await this.prune(input.keep);
    return this.center();
  }

  /** Today's (Tehran) slot for the scheduled backup. */
  private slot(hour: number, now = new Date()) {
    return new Date(tehranDayStart(tehranYmd(now)).getTime() + hour * HOUR);
  }

  private async nextRunAt(s: BackupSettings): Promise<Date | null> {
    if (!s.enabled) return null;
    const today = this.slot(s.hour);
    const done = await this.prisma.client.backupRun.count({ where: { kind: 'scheduled', startedAt: { gte: today }, status: { in: ['running', 'succeeded'] } } });
    if (done) return new Date(today.getTime() + 24 * HOUR);
    return today > new Date() ? today : new Date();
  }

  /** Runs the daily backup once its hour has come and nothing has run in today's slot yet. */
  async tick(now = new Date()) {
    if (this.busy) return;
    const s = await this.settings();
    if (!s.enabled) return;
    const slot = this.slot(s.hour, now);
    if (now < slot) return;
    const done = await this.prisma.client.backupRun.count({ where: { kind: 'scheduled', startedAt: { gte: slot }, status: { in: ['running', 'succeeded'] } } });
    if (done) return;
    await this.run('scheduled', null, '');
  }

  // ─── Backup ────────────────────────────────────────────────────────────────

  /** For the system status page (P-68): the schedule and the database schema version, no paths or secrets. */
  async status(): Promise<{ schedulerOn: boolean; dailyEnabled: boolean; hour: number; keep: number; dirFromEnv: boolean; schemaVersion: string }> {
    const [s, schemaVersion] = await Promise.all([this.settings(), this.schemaVersion()]);
    return { schedulerOn: this.config.backup.scheduler, dailyEnabled: s.enabled, hour: s.hour, keep: s.keep, dirFromEnv: !!process.env.BACKUP_DIR?.trim(), schemaVersion };
  }

  private async schemaVersion(): Promise<string> {
    const rows = await this.prisma.client.$queryRawUnsafe<{ migration_name: string }[]>(
      'select migration_name from _prisma_migrations where finished_at is not null and rolled_back_at is null order by migration_name desc limit 1',
    );
    return rows[0]?.migration_name ?? '';
  }

  private async tableRows(): Promise<Record<string, number>> {
    const tables = await this.prisma.client.$queryRawUnsafe<{ tablename: string }[]>("select tablename from pg_tables where schemaname = 'public' order by tablename");
    const out: Record<string, number> = {};
    for (const { tablename } of tables) {
      if ((OWN_TABLES as readonly string[]).includes(tablename) || !/^[a-z_][a-z0-9_]*$/i.test(tablename)) continue;
      const [r] = await this.prisma.client.$queryRawUnsafe<{ n: bigint }[]>(`select count(*)::bigint as n from "${tablename}"`);
      out[tablename] = Number(r?.n ?? 0);
    }
    return out;
  }

  private dir(id: string) {
    return path.join(this.root, id);
  }

  private take(kind: 'backup' | 'restore') {
    if (this.busy) throw new ConflictException(BUSY);
    this.busy = kind;
  }

  /** Manual backup from the panel. */
  async manual(actor: Actor, note: string): Promise<BackupCenterView> {
    this.take('backup');
    try {
      await this.create('manual', actor.id, note, actor.ip);
    } finally {
      this.busy = null;
    }
    return this.center();
  }

  private async run(kind: BackupKind, actorId: string | null, note: string) {
    this.take('backup');
    try {
      return await this.create(kind, actorId, note, null);
    } finally {
      this.busy = null;
    }
  }

  /** Takes one backup (the caller holds the lock). Never throws for a failed backup: the run records why. */
  private async create(kind: BackupKind, actorId: string | null, note: string, ip: string | null): Promise<Run> {
    const run = await this.prisma.client.backupRun.create({ data: { kind, note, actorId } });
    const dir = this.dir(run.id);
    try {
      await mkdir(dir, { recursive: true });
      const [schemaVersion, tableRows] = await Promise.all([this.schemaVersion(), this.tableRows()]);
      const dump = path.join(dir, 'db.dump');
      await exec('pg_dump', ['--format=custom', '--no-owner', '--no-privileges', `--file=${dump}`, ...OWN_TABLES.map((t) => `--exclude-table=public.${t}`)], pgEnv(this.config.databaseUrl));
      const dbSha256 = await sha256(dump);
      const { size: dbBytes } = await stat(dump);
      const files = await this.files.exportAll(path.join(dir, 'files'));
      const manifest = { id: run.id, kind, startedAt: run.startedAt.toISOString(), schemaVersion, dbSha256, dbBytes, tableRows, files };
      await writeFile(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2), { flag: 'wx' });
      const done = await this.prisma.client.backupRun.update({
        where: { id: run.id },
        data: { status: 'succeeded', finishedAt: new Date(), dbBytes, dbSha256, fileCount: files.count, fileBytes: files.bytes, tableRows, schemaVersion },
      });
      await this.audit.record({ actorId, action: 'backup.created', entityType: 'backup_run', entityId: run.id, ip, data: { kind, dbBytes, files: files.count } });
      if (kind !== 'pre_restore') await this.prune((await this.settings()).keep);
      return done;
    } catch (e) {
      const error = (e as Error).message.slice(0, 800);
      this.log.error(`backup ${run.id} failed: ${error}`);
      await rm(dir, { recursive: true, force: true });
      const failed = await this.prisma.client.backupRun.update({ where: { id: run.id }, data: { status: 'failed', finishedAt: new Date(), error } });
      await this.audit.record({ actorId, action: 'backup.failed', entityType: 'backup_run', entityId: run.id, ip, data: { kind, error } });
      return failed;
    }
  }

  /** Keeps the newest `keep` successful backups; older ones lose their folder and are marked expired. */
  private async prune(keep: number) {
    const ok = await this.prisma.client.backupRun.findMany({ where: { status: 'succeeded' }, orderBy: { startedAt: 'desc' }, select: { id: true } });
    for (const r of ok.slice(keep)) {
      await rm(this.dir(r.id), { recursive: true, force: true });
      await this.prisma.client.backupRun.update({ where: { id: r.id }, data: { status: 'expired' } });
    }
  }

  // ─── Restore ───────────────────────────────────────────────────────────────

  private blocked(r: Run, schema: string): string | null {
    if (r.status !== 'succeeded') return 'فقط نسخه‌های موفق بازیابی می‌شوند.';
    if (r.schemaVersion !== schema) return 'این نسخه پیش از به‌روزرسانی ساختار پایگاه داده گرفته شده است؛ بازیابی آن از این‌جا ممکن نیست و کار فنی جداگانه می‌خواهد.';
    return null;
  }

  /**
   * Replaces the database with the backup. Order: checks (status, schema, checksum) → safety backup of the current
   * state → maintenance (other requests refused) → pg_restore in one transaction, keeping the activity history and
   * the backup records → files missing from storage are copied back. A failed restore changes nothing.
   */
  async restore(actor: Actor, backupId: string, note: string): Promise<RestoreRunView> {
    const b = await this.prisma.client.backupRun.findUnique({ where: { id: backupId } });
    if (!b) throw new NotFoundException('این نسخه‌ی پشتیبان پیدا نشد.');
    const reason = this.blocked(b, await this.schemaVersion());
    if (reason) throw new ConflictException(reason);
    const dir = this.dir(b.id);
    const dump = path.join(dir, 'db.dump');
    const present = await access(dump).then(() => true, () => false);
    if (!present || (await sha256(dump)) !== b.dbSha256) throw new ConflictException('فایل این نسخه‌ی پشتیبان پیدا نشد یا دست‌خورده است؛ بازیابی انجام نشد.');

    this.take('restore');
    let rr: { id: string } | null = null;
    try {
      // The safety backup runs before maintenance starts, so a failure there leaves everything as it was.
      const safety = await this.create('pre_restore', actor.id, `پیش از بازیابی نسخه‌ی ${b.startedAt.toISOString()}`, actor.ip);
      rr = await this.prisma.client.restoreRun.create({ data: { backupId: b.id, safetyBackupId: safety.id, note, actorId: actor.id } });
      if (safety.status !== 'succeeded') throw new Error('نسخه‌ی پشتیبان ایمنی از وضعیت فعلی گرفته نشد؛ بازیابی انجام نشد.');
      const env = pgEnv(this.config.databaseUrl);
      const list = (await exec('pg_restore', ['--list', dump], env))
        .split('\n')
        .filter((l) => l.trim() && !KEEP_ON_RESTORE.test(l))
        .join('\n');
      const listFile = path.join(dir, `restore-${rr.id}.list`);
      await writeFile(listFile, list);
      await exec('pg_restore', ['--clean', '--if-exists', '--no-owner', '--no-privileges', '--single-transaction', `--use-list=${listFile}`, `--dbname=${env.PGDATABASE}`, dump], env);
      await rm(listFile, { force: true });
      const filesRestored = await this.files.importMissing(path.join(dir, 'files'));
      await this.prisma.client.restoreRun.update({ where: { id: rr.id }, data: { status: 'succeeded', finishedAt: new Date(), filesRestored } });
      await this.audit.record({ actorId: actor.id, action: 'backup.restored', entityType: 'backup_run', entityId: b.id, ip: actor.ip, data: { restoreId: rr.id, safetyBackupId: safety.id, filesRestored, note } });
    } catch (e) {
      const error = (e as Error).message.slice(0, 800);
      this.log.error(`restore of ${b.id} failed: ${error}`);
      if (rr) await this.prisma.client.restoreRun.update({ where: { id: rr.id }, data: { status: 'failed', finishedAt: new Date(), error } });
      await this.audit.record({ actorId: actor.id, action: 'backup.restore_failed', entityType: 'backup_run', entityId: b.id, ip: actor.ip, data: { restoreId: rr?.id, error } });
    } finally {
      this.busy = null;
    }
    if (!rr) throw new ConflictException('بازیابی آغاز نشد.');
    const views = await this.restoreViews([await this.prisma.client.restoreRun.findUniqueOrThrow({ where: { id: rr.id }, include: { backup: true } })]);
    return views[0]!;
  }

  // ─── Views ─────────────────────────────────────────────────────────────────

  private async runViews(rows: Run[], schema: string): Promise<BackupRunView[]> {
    const people = await this.users.basics(rows.map((r) => r.actorId).filter((x): x is string => !!x));
    return rows.map((r) => {
      const counts = (r.tableRows ?? {}) as Record<string, number>;
      const blockedReason = this.blocked(r, schema);
      return {
        id: r.id,
        kind: r.kind as BackupKind,
        status: r.status as BackupStatus,
        note: r.note,
        actor: r.actorId ? (people.get(r.actorId)?.fullName ?? '—') : null,
        startedAt: r.startedAt.toISOString(),
        finishedAt: r.finishedAt?.toISOString() ?? null,
        dbBytes: Number(r.dbBytes),
        fileCount: r.fileCount,
        fileBytes: Number(r.fileBytes),
        tables: Object.keys(counts).length,
        rows: Object.values(counts).reduce((a, b) => a + b, 0),
        schemaVersion: r.schemaVersion,
        error: r.error,
        restorable: !blockedReason,
        blockedReason,
      };
    });
  }

  private async restoreViews(rows: Prisma.RestoreRunGetPayload<{ include: { backup: true } }>[]): Promise<RestoreRunView[]> {
    const people = await this.users.basics(rows.map((r) => r.actorId));
    return rows.map((r) => ({
      id: r.id,
      status: r.status as RestoreStatus,
      backup: { id: r.backupId, startedAt: r.backup.startedAt.toISOString(), kind: r.backup.kind as BackupKind },
      safetyBackupId: r.safetyBackupId,
      note: r.note,
      actor: people.get(r.actorId)?.fullName ?? '—',
      startedAt: r.startedAt.toISOString(),
      finishedAt: r.finishedAt?.toISOString() ?? null,
      filesRestored: r.filesRestored,
      error: r.error,
    }));
  }

  async center(): Promise<BackupCenterView> {
    const [settings, schema, runs, restores, last] = await Promise.all([
      this.settings(),
      this.schemaVersion(),
      this.prisma.client.backupRun.findMany({ orderBy: { startedAt: 'desc' }, take: 60 }),
      this.prisma.client.restoreRun.findMany({ orderBy: { startedAt: 'desc' }, take: 20, include: { backup: true } }),
      this.prisma.client.backupRun.findFirst({ where: { status: 'succeeded' }, orderBy: { startedAt: 'desc' } }),
    ]);
    const kept = runs.filter((r) => r.status === 'succeeded');
    const next = await this.nextRunAt(settings);
    return {
      settings,
      nextRunAt: next?.toISOString() ?? null,
      lastSuccess: last ? (await this.runViews([last], schema))[0]! : null,
      busy: this.busy,
      schemaVersion: schema,
      storage: { label: 'پوشه‌ی پشتیبان سرور', usedBytes: kept.reduce((a, r) => a + Number(r.dbBytes) + Number(r.fileBytes), 0), kept: kept.length },
      runs: await this.runViews(runs, schema),
      restores: await this.restoreViews(restores),
    };
  }
}
