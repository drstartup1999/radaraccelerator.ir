import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Answers, FormDefinition } from '@radar/contracts';
import type { Prisma } from '@radar/db';
import { PrismaService } from '../../core/prisma.service.js';
import { FormsService } from '../forms/forms.service.js';

const STALE = { message: 'درخواست در این فاصله تغییر کرده است؛ شاید هم‌تیمی شما آن را ویرایش کرده باشد. صفحه را دوباره باز کنید.', code: 'stale' };

export type ApplicationRow = Prisma.ApplicationGetPayload<object>;
export type ProgramForm = { id: string; name: string; number: number; definition: FormDefinition };

/**
 * Public service of the admission module for applications (Company spec §13.2 C). It owns the applications
 * table; callers (the company workspace) decide who may act and move the enrollment.
 */
@Injectable()
export class ApplicationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly forms: FormsService,
  ) {}

  /** The form a program collects applications with now: the published version on its application stage. */
  async programForm(programId: string): Promise<ProgramForm | null> {
    const stage = await this.prisma.client.admissionStage.findUnique({ where: { programId_kind: { programId, kind: 'application' } }, select: { formVersionId: true } });
    return stage?.formVersionId ? this.forms.version(stage.formVersionId) : null;
  }

  /** Programs among these whose application form is published. */
  async formReady(programIds: string[]): Promise<Set<string>> {
    if (!programIds.length) return new Set();
    const rows = await this.prisma.client.admissionStage.findMany({ where: { programId: { in: programIds }, kind: 'application', formVersionId: { not: null } }, select: { programId: true } });
    return new Set(rows.map((r) => r.programId));
  }

  formVersion(versionId: string) {
    return this.forms.version(versionId);
  }

  /** Newest submitted applications in these programs (coach dashboard). */
  recentSubmitted(programIds: string[], take = 6): Promise<ApplicationRow[]> {
    if (!programIds.length) return Promise.resolve([]);
    return this.prisma.client.application.findMany({ where: { programId: { in: programIds }, status: 'submitted' }, orderBy: { submittedAt: 'desc' }, take });
  }

  /** A submitted application by id, for staff (callers check the program is theirs). */
  async submittedById(id: string): Promise<ApplicationRow> {
    const row = await this.prisma.client.application.findFirst({ where: { id, status: 'submitted' } });
    if (!row) throw new NotFoundException('این درخواست پیدا نشد.');
    return row;
  }

  /** Submitted applications in these programs, oldest submission first. */
  submittedIn(programIds: string[], companyIds?: string[]): Promise<ApplicationRow[]> {
    if (!programIds.length) return Promise.resolve([]);
    return this.prisma.client.application.findMany({
      where: { programId: { in: programIds }, status: 'submitted', ...(companyIds ? { companyId: { in: companyIds } } : {}) },
      orderBy: { submittedAt: 'asc' },
    });
  }

  /** A company's applications, newest activity first. */
  forCompany(companyId: string): Promise<ApplicationRow[]> {
    return this.prisma.client.application.findMany({ where: { companyId }, orderBy: [{ updatedAt: 'desc' }], take: 50 });
  }

  async byId(companyId: string, id: string): Promise<ApplicationRow> {
    const row = await this.prisma.client.application.findFirst({ where: { id, companyId } });
    if (!row) throw new NotFoundException('این درخواست پیدا نشد.');
    return row;
  }

  async create(input: { companyId: string; programId: string; formVersionId: string; actorId: string }): Promise<ApplicationRow> {
    try {
      return await this.prisma.client.application.create({
        data: { companyId: input.companyId, programId: input.programId, formVersionId: input.formVersionId, answers: {}, createdById: input.actorId, updatedById: input.actorId },
      });
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') throw new ConflictException({ message: 'برای این برنامه پیش‌تر درخواست ساخته شده است.', code: 'exists' });
      throw e;
    }
  }

  /** Saves a draft's answers when nobody changed it since the caller read it. */
  async saveDraft(row: ApplicationRow, input: { answers: Answers; formVersionId: string; expectedUpdatedAt: string; actorId: string }): Promise<ApplicationRow> {
    const { count } = await this.prisma.client.application.updateMany({
      where: { id: row.id, status: 'draft', updatedAt: new Date(input.expectedUpdatedAt) },
      data: { answers: input.answers, formVersionId: input.formVersionId, updatedById: input.actorId },
    });
    if (!count) throw new ConflictException(STALE);
    return this.prisma.client.application.findUniqueOrThrow({ where: { id: row.id } });
  }

  /** Freezes a draft as submitted, inside the caller's transaction (which also moves the enrollment). */
  async markSubmitted(
    tx: Prisma.TransactionClient,
    input: { id: string; expectedUpdatedAt: string; answers: Answers; formVersionId: string; profileSnapshot: Prisma.InputJsonValue; enrollmentId: string; actorId: string; at: Date },
  ): Promise<void> {
    const { count } = await tx.application.updateMany({
      where: { id: input.id, status: 'draft', updatedAt: new Date(input.expectedUpdatedAt) },
      data: {
        status: 'submitted',
        answers: input.answers,
        formVersionId: input.formVersionId,
        profileSnapshot: input.profileSnapshot,
        enrollmentId: input.enrollmentId,
        submittedAt: input.at,
        submittedById: input.actorId,
        updatedById: input.actorId,
      },
    });
    if (!count) throw new ConflictException(STALE);
  }

  /** Deletes a draft that was never submitted. Submitted applications are never deleted. */
  async discard(row: ApplicationRow, expectedUpdatedAt: string): Promise<void> {
    const { count } = await this.prisma.client.application.deleteMany({ where: { id: row.id, status: 'draft', updatedAt: new Date(expectedUpdatedAt) } });
    if (!count) throw new ConflictException(STALE);
  }
}
