import { Injectable } from '@nestjs/common';
import type { AdminPermission, ImportFieldDef, ImportRowStatus } from '@radar/contracts';

/** One checked row: its status, a short label and the messages to show (P-64). */
export interface ImportCheck {
  status: ImportRowStatus;
  label: string;
  messages: string[];
}

/**
 * An import target (Admin §10.3; 7.3c, P-64). The owning module registers it and creates records through its own
 * service, with the same rules and audit entries as entering them one by one.
 */
export interface ImportTarget {
  key: string;
  label: string;
  description: string;
  /** Admin permission needed on top of system.manage. */
  permission: AdminPermission;
  fields: ImportFieldDef[];
  /** Checks every row (values by field key, trimmed); duplicates within the file and against stored data. */
  check(rows: Record<string, string>[]): Promise<ImportCheck[]>;
  /** Creates one row that passed the check; throws with a Persian message when it no longer can. */
  create(actor: { id: string; ip: string | null }, row: Record<string, string>): Promise<void>;
}

@Injectable()
export class ImportTargetRegistry {
  private readonly targets = new Map<string, ImportTarget>();

  register(t: ImportTarget): void {
    if (this.targets.has(t.key)) throw new Error(`Import target ${t.key} is registered twice`);
    this.targets.set(t.key, t);
  }

  get(key: string): ImportTarget | undefined {
    return this.targets.get(key);
  }

  list(): ImportTarget[] {
    return [...this.targets.values()];
  }
}

/** First Persian message of a thrown error (Nest exceptions carry it in the response). */
export function errorMessage(e: unknown): string {
  const r = (e as { getResponse?: () => unknown }).getResponse?.();
  if (r && typeof r === 'object' && 'message' in r) {
    const m = (r as { message: unknown }).message;
    if (typeof m === 'string') return m;
    if (Array.isArray(m) && typeof m[0] === 'string') return m[0];
  }
  return e instanceof Error && e.message ? e.message : 'ثبت نشد.';
}
