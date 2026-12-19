import { z } from 'zod';

/**
 * Backup and recovery (7.3e, P-67; Admin §10.4). A backup is a PostgreSQL dump of every table plus a copy of every
 * stored file, with a manifest and checksums. Restore replaces the database with the backup (the activity history
 * and the backup records themselves are kept), copies back files that are missing, and always takes a safety
 * backup first. Only `backup.manage` reaches any of it.
 */

export const BACKUP_KINDS = ['manual', 'scheduled', 'pre_restore'] as const;
export type BackupKind = (typeof BACKUP_KINDS)[number];
export const BACKUP_KIND_LABELS: Record<BackupKind, string> = { manual: 'دستی', scheduled: 'زمان‌بندی‌شده', pre_restore: 'پیش از بازیابی' };

export const BACKUP_STATUSES = ['running', 'succeeded', 'failed', 'expired'] as const;
export type BackupStatus = (typeof BACKUP_STATUSES)[number];
export const BACKUP_STATUS_LABELS: Record<BackupStatus, string> = { running: 'در حال انجام', succeeded: 'موفق', failed: 'ناموفق', expired: 'حذف‌شده طبق نگه‌داری' };

export const RESTORE_STATUSES = ['running', 'succeeded', 'failed'] as const;
export type RestoreStatus = (typeof RESTORE_STATUSES)[number];
export const RESTORE_STATUS_LABELS: Record<RestoreStatus, string> = { running: 'در حال انجام', succeeded: 'انجام شد', failed: 'ناموفق' };

/** The phrase an admin types to confirm a restore. */
export const RESTORE_CONFIRM_PHRASE = 'بازیابی';

export const BACKUP_LIMITS = { keepMin: 3, keepMax: 60, noteMax: 300 } as const;

export const backupSettingsSchema = z.object({
  enabled: z.boolean(),
  /** Hour of day in Tehran when the daily backup runs. */
  hour: z.number().int().min(0, 'ساعت درست نیست.').max(23, 'ساعت درست نیست.'),
  keep: z.number().int().min(BACKUP_LIMITS.keepMin, `دست‌کم ${BACKUP_LIMITS.keepMin.toLocaleString('fa-IR')} نسخه نگه داشته شود.`).max(BACKUP_LIMITS.keepMax, `حداکثر ${BACKUP_LIMITS.keepMax.toLocaleString('fa-IR')} نسخه.`),
});
export type BackupSettings = z.output<typeof backupSettingsSchema>;

export const backupRunSchema = z.object({ note: z.string().trim().max(BACKUP_LIMITS.noteMax, 'توضیح حداکثر ۳۰۰ نویسه است.').optional().default('') });

export const restoreSchema = z.object({
  confirm: z.string().trim().refine((v) => v === RESTORE_CONFIRM_PHRASE, `برای تأیید، واژه‌ی «${RESTORE_CONFIRM_PHRASE}» را بنویسید.`),
  note: z.string().trim().min(5, 'دلیل بازیابی را دست‌کم در ۵ نویسه بنویسید.').max(BACKUP_LIMITS.noteMax, 'دلیل حداکثر ۳۰۰ نویسه است.'),
});

export interface BackupRunView {
  id: string;
  kind: BackupKind;
  status: BackupStatus;
  note: string;
  actor: string | null;
  startedAt: string;
  finishedAt: string | null;
  /** Database dump size in bytes. */
  dbBytes: number;
  fileCount: number;
  fileBytes: number;
  tables: number;
  rows: number;
  schemaVersion: string;
  error: string | null;
  /** Whether this backup can be restored now; otherwise why not. */
  restorable: boolean;
  blockedReason: string | null;
}

export interface RestoreRunView {
  id: string;
  status: RestoreStatus;
  backup: { id: string; startedAt: string; kind: BackupKind };
  safetyBackupId: string | null;
  note: string;
  actor: string | null;
  startedAt: string;
  finishedAt: string | null;
  filesRestored: number;
  error: string | null;
}

export interface BackupCenterView {
  settings: BackupSettings;
  /** Next scheduled run (ISO), null when the schedule is off. */
  nextRunAt: string | null;
  lastSuccess: BackupRunView | null;
  busy: 'backup' | 'restore' | null;
  schemaVersion: string;
  storage: { label: string; usedBytes: number; kept: number };
  runs: BackupRunView[];
  restores: RestoreRunView[];
}
