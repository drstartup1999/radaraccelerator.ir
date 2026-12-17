import { createHash, randomUUID } from 'node:crypto';
import type { Readable } from 'node:stream';
import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { cleanFileName, FILE_KIND_LABELS, kindOfMime, type FileKind, type FileMeta } from '@radar/contracts';
import type { Prisma } from '@radar/db';
import { fileTypeFromBuffer } from 'file-type';
import { APP_CONFIG, type AppConfig } from '../../core/config.js';
import { PrismaService } from '../../core/prisma.service.js';
import { createStorage, type FileStorage } from './storage.js';

export type FileOwner = { type: 'company'; id: string };
type Row = Prisma.StoredFileGetPayload<object>;

/** Malware scanning hook (global spec: "malware-scan hook"). No scanner is connected yet (P-35). */
export interface FileScanner {
  scan(body: Buffer, mime: string): Promise<'clean' | 'infected' | 'skipped'>;
}
export const FILE_SCANNER = Symbol('FILE_SCANNER');
export const noScanner: FileScanner = { scan: async () => 'skipped' };

const toMeta = (r: Row): FileMeta => ({ id: r.id, name: r.name, kind: kindOfMime(r.mime) ?? 'pdf', size: r.size, createdAt: r.createdAt.toISOString() });
const mb = (n: number) => n.toLocaleString('fa-IR');

/**
 * Public service of the files module. Other modules decide *who* may upload or read; this service checks
 * what a file is (from its bytes), stores it under a generated key and keeps the metadata.
 */
@Injectable()
export class FilesService {
  private readonly storage: FileStorage;
  constructor(
    private readonly prisma: PrismaService,
    @Inject(APP_CONFIG) config: AppConfig,
    @Inject(FILE_SCANNER) private readonly scanner: FileScanner,
  ) {
    this.storage = createStorage(config.files);
  }

  async store(input: { owner: FileOwner; purpose: string; name: string; body: Buffer; kinds: readonly FileKind[]; maxMb: number; actorId: string }): Promise<FileMeta> {
    if (!input.body.length) throw new BadRequestException({ message: 'فایل خالی است.', code: 'empty' });
    if (input.body.length > input.maxMb * 1024 * 1024) throw new BadRequestException({ message: `حجم فایل بیشتر از ${mb(input.maxMb)} مگابایت است.`, code: 'too_large' });
    const type = await fileTypeFromBuffer(input.body);
    const kind = type ? kindOfMime(type.mime) : null;
    if (!type || !kind || !input.kinds.includes(kind)) {
      throw new BadRequestException({ message: `این نوع فایل پذیرفته نیست. فقط ${input.kinds.map((k) => FILE_KIND_LABELS[k]).join('، ')}.`, code: 'type' });
    }
    const scan = await this.scanner.scan(input.body, type.mime);
    if (scan === 'infected') throw new BadRequestException({ message: 'این فایل پذیرفته نشد.', code: 'infected' });
    const id = randomUUID();
    const storageKey = `${input.owner.type}/${input.owner.id}/${id}`;
    await this.storage.put(storageKey, input.body, type.mime);
    const row = await this.prisma.client.storedFile.create({
      data: {
        id,
        ownerType: input.owner.type,
        ownerId: input.owner.id,
        purpose: input.purpose,
        name: cleanFileName(input.name),
        mime: type.mime,
        size: input.body.length,
        sha256: createHash('sha256').update(input.body).digest('hex'),
        storageKey,
        scanStatus: scan,
        uploadedById: input.actorId,
      },
    });
    return toMeta(row);
  }

  /** Metadata of files that belong to this owner (deleted ones left out unless linked to a final record). */
  async owned(owner: FileOwner, ids: readonly string[], purpose?: string): Promise<Map<string, FileMeta>> {
    const unique = [...new Set(ids)].filter((x) => /^[0-9a-f-]{36}$/.test(x));
    if (!unique.length) return new Map();
    const rows = await this.prisma.client.storedFile.findMany({
      where: { id: { in: unique }, ownerType: owner.type, ownerId: owner.id, ...(purpose ? { purpose } : {}), OR: [{ deletedAt: null }, { linkedId: { not: null } }] },
    });
    return new Map(rows.map((r) => [r.id, toMeta(r)]));
  }

  /** Attaches files to a final record, inside the caller's transaction. Linked files can no longer be deleted. */
  async link(tx: Prisma.TransactionClient, owner: FileOwner, ids: readonly string[], record: { type: string; id: string }): Promise<void> {
    if (!ids.length) return;
    await tx.storedFile.updateMany({ where: { id: { in: [...ids] }, ownerType: owner.type, ownerId: owner.id, linkedId: null }, data: { linkedType: record.type, linkedId: record.id } });
  }

  /** Every live file of an owner, newest first, with what the caller needs to place it (P-36). */
  async list(owner: FileOwner): Promise<(FileMeta & { purpose: string; uploadedById: string; linked: { type: string; id: string } | null })[]> {
    const rows = await this.prisma.client.storedFile.findMany({
      where: { ownerType: owner.type, ownerId: owner.id, OR: [{ deletedAt: null }, { linkedId: { not: null } }] },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
    return rows.map((r) => ({ ...toMeta(r), purpose: r.purpose, uploadedById: r.uploadedById, linked: r.linkedType && r.linkedId ? { type: r.linkedType, id: r.linkedId } : null }));
  }

  /** Soft delete (global spec: soft delete by default). A file linked to a final record cannot be removed. */
  async remove(owner: FileOwner, id: string): Promise<void> {
    const n = await this.prisma.client.storedFile.updateMany({ where: { id, ownerType: owner.type, ownerId: owner.id, deletedAt: null, linkedId: null }, data: { deletedAt: new Date() } });
    if (!n.count) throw new NotFoundException('فایل پیدا نشد یا قابل حذف نیست.');
  }

  /** Opens a file for an authorized download. The caller has already decided the reader may see this owner's files. */
  async open(owner: FileOwner, id: string): Promise<{ meta: FileMeta; mime: string; stream: Readable }> {
    const row = await this.prisma.client.storedFile.findFirst({ where: { id, ownerType: owner.type, ownerId: owner.id, OR: [{ deletedAt: null }, { linkedId: { not: null } }] } });
    if (!row) throw new NotFoundException('فایل پیدا نشد.');
    return { meta: toMeta(row), mime: row.mime, stream: await this.storage.get(row.storageKey) };
  }
}
