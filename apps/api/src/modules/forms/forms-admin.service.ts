import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  EMPTY_FORM_DEFINITION,
  allFields,
  formDefinitionSchema,
  publishProblems,
  type FormDefinition,
  type FormPurpose,
  type FormTemplateDetail,
  type FormTemplateRow,
  type FormTemplateStatus,
  type FormVersionSummary,
  type FormVersionView,
  type TemplateQuery,
} from '@radar/contracts';
import { Prisma } from '@radar/db';
import { PrismaService } from '../../core/prisma.service.js';
import { AccessService } from '../access/access.service.js';
import { AuditService } from '../audit/audit.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';

type Actor = { id: string; ip: string | null };
type TemplateRecord = Prisma.FormTemplateGetPayload<{ include: { versions: { select: { number: true; definition: true } } } }>;

const STALE = 'این قالب در این فاصله تغییر کرده است. صفحه را دوباره باز کنید تا آخرین نسخه را ببینید.';
const ARCHIVED = 'قالب بایگانی‌شده فقط خواندنی است. اول آن را بازگردانید.';

/** Stored JSON is re-validated; a definition that no longer parses is treated as empty rather than shown half-broken. */
const parseDefinition = (raw: unknown): FormDefinition => {
  const r = formDefinitionSchema.safeParse(raw);
  return r.success ? r.data : EMPTY_FORM_DEFINITION;
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Reusable form & assessment templates (Admin spec §4.5, §10.5).
 * Reads need templates.view; writes need templates.manage. A template's draft can be edited freely;
 * publishing copies it into a new numbered version, which is never changed afterwards. Builders of
 * other modules (admission stages, reports, course assessments) reference a version id.
 */
@Injectable()
export class FormsAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly users: UserDirectoryService,
    private readonly audit: AuditService,
  ) {}

  // ── reads ────────────────────────────────────────────────────────────────

  async list(actorId: string, query: TemplateQuery): Promise<{ items: FormTemplateRow[]; counts: Record<FormTemplateStatus, number> }> {
    await this.access.require(actorId, 'templates.view');
    const where: Prisma.FormTemplateWhereInput = {};
    if (query.status !== 'all') where.status = query.status;
    if (query.purpose !== 'all') where.purpose = query.purpose;
    if (query.q) where.name = { contains: query.q, mode: 'insensitive' };
    const [rows, grouped] = await Promise.all([
      this.prisma.client.formTemplate.findMany({
        where,
        include: { versions: { select: { number: true, definition: true }, orderBy: { number: 'desc' }, take: 1 } },
        orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
        take: 200,
      }),
      this.prisma.client.formTemplate.groupBy({ by: ['status'], _count: { _all: true } }),
    ]);
    const counts: Record<FormTemplateStatus, number> = { active: 0, archived: 0 };
    for (const g of grouped) counts[g.status as FormTemplateStatus] = g._count._all;
    return { items: rows.map((t) => this.row(t)), counts };
  }

  async detail(actorId: string, id: string): Promise<FormTemplateDetail> {
    await this.access.require(actorId, 'templates.view');
    const t = await this.prisma.client.formTemplate.findUnique({
      where: { id },
      include: { versions: { select: { number: true, definition: true }, orderBy: { number: 'desc' }, take: 1 } },
    });
    if (!t) throw new NotFoundException('این قالب پیدا نشد.');
    const versions = await this.prisma.client.formVersion.findMany({ where: { templateId: id }, orderBy: { number: 'desc' } });
    const people = await this.users.basics(versions.flatMap((v) => (v.publishedById ? [v.publishedById] : [])));
    return {
      ...this.row(t),
      draft: parseDefinition(t.draft),
      versions: versions.map((v) => this.versionSummary(v, people)),
    };
  }

  async version(actorId: string, templateId: string, number: number): Promise<FormVersionView> {
    await this.access.require(actorId, 'templates.view');
    const v = await this.prisma.client.formVersion.findUnique({ where: { templateId_number: { templateId, number } }, include: { template: true } });
    if (!v) throw new NotFoundException('این نسخه پیدا نشد.');
    const people = await this.users.basics(v.publishedById ? [v.publishedById] : []);
    return {
      ...this.versionSummary(v, people),
      templateId,
      templateName: v.template.name,
      purpose: v.template.purpose as FormPurpose,
      definition: parseDefinition(v.definition),
    };
  }

  // ── writes ───────────────────────────────────────────────────────────────

  async create(actor: Actor, input: { name: string; purpose: FormPurpose; description: string | null; copyOf?: string }) {
    await this.access.require(actor.id, 'templates.manage');
    let draft: FormDefinition = EMPTY_FORM_DEFINITION;
    if (input.copyOf) {
      const source = await this.prisma.client.formTemplate.findUnique({ where: { id: input.copyOf } });
      if (!source) throw new NotFoundException('قالب مبدأ پیدا نشد.');
      draft = parseDefinition(source.draft);
    }
    const t = await this.prisma.client.formTemplate.create({
      data: { name: input.name, purpose: input.purpose, description: input.description, draft: draft as Prisma.InputJsonValue },
    });
    await this.log(actor, input.copyOf ? 'form_template.duplicated' : 'form_template.created', t.id, { name: input.name, ...(input.copyOf ? { copyOf: input.copyOf } : {}) });
    return this.detail(actor.id, t.id);
  }

  async updateInfo(actor: Actor, id: string, input: { name: string; purpose: FormPurpose; description: string | null; expectedUpdatedAt: string }) {
    await this.writable(actor, id);
    await this.touch(id, input.expectedUpdatedAt, { name: input.name, purpose: input.purpose, description: input.description });
    await this.log(actor, 'form_template.info_updated', id, { name: input.name, purpose: input.purpose });
    return this.detail(actor.id, id);
  }

  /** Autosaved draft. Not audited per keystroke: publishing is the recorded event. */
  async saveDraft(actor: Actor, id: string, input: { definition: FormDefinition; expectedUpdatedAt: string }) {
    await this.writable(actor, id);
    await this.touch(id, input.expectedUpdatedAt, { draft: input.definition as Prisma.InputJsonValue });
    return this.detail(actor.id, id);
  }

  async publish(actor: Actor, id: string, input: { note: string; expectedUpdatedAt: string }) {
    const t = await this.writable(actor, id);
    const draft = parseDefinition(t.draft);
    const problems = publishProblems(draft);
    if (problems.length) throw new BadRequestException({ message: problems[0], problems });
    const latest = t.versions[0];
    if (latest && same(parseDefinition(latest.definition), draft)) throw new BadRequestException('از آخرین نسخه تغییری نکرده است.');
    const number = (latest?.number ?? 0) + 1;
    await this.prisma.client.$transaction(async (tx) => {
      // Bumping updatedAt guards against publishing a draft someone else just changed.
      const { count } = await tx.formTemplate.updateMany({ where: { id, updatedAt: new Date(input.expectedUpdatedAt) }, data: { updatedAt: new Date() } });
      if (count === 0) throw new ConflictException({ statusCode: 409, message: STALE, code: 'stale' });
      await tx.formVersion.create({
        data: { templateId: id, number, definition: draft as Prisma.InputJsonValue, note: input.note || null, publishedById: actor.id },
      });
    });
    await this.log(actor, 'form_template.published', id, { version: number, fields: allFields(draft).length });
    return this.detail(actor.id, id);
  }

  async setStatus(actor: Actor, id: string, input: { status: FormTemplateStatus; expectedUpdatedAt: string }) {
    await this.access.require(actor.id, 'templates.manage');
    const t = await this.find(id);
    if (t.status === input.status) return this.detail(actor.id, id);
    await this.touch(id, input.expectedUpdatedAt, { status: input.status });
    await this.log(actor, input.status === 'archived' ? 'form_template.archived' : 'form_template.restored', id, {});
    return this.detail(actor.id, id);
  }

  // ── helpers ──────────────────────────────────────────────────────────────

  private async find(id: string): Promise<TemplateRecord> {
    const t = await this.prisma.client.formTemplate.findUnique({
      where: { id },
      include: { versions: { select: { number: true, definition: true }, orderBy: { number: 'desc' }, take: 1 } },
    });
    if (!t) throw new NotFoundException('این قالب پیدا نشد.');
    return t;
  }

  private async writable(actor: Actor, id: string) {
    await this.access.require(actor.id, 'templates.manage');
    const t = await this.find(id);
    if (t.status === 'archived') throw new BadRequestException(ARCHIVED);
    return t;
  }

  private async touch(id: string, expectedUpdatedAt: string, data: Prisma.FormTemplateUpdateManyMutationInput) {
    const { count } = await this.prisma.client.formTemplate.updateMany({
      where: { id, updatedAt: new Date(expectedUpdatedAt) },
      data: { ...data, updatedAt: new Date() },
    });
    if (count === 0) throw new ConflictException({ statusCode: 409, message: STALE, code: 'stale' });
  }

  private row(t: TemplateRecord): FormTemplateRow {
    const draft = parseDefinition(t.draft);
    const latest = t.versions[0];
    return {
      id: t.id,
      name: t.name,
      purpose: t.purpose as FormPurpose,
      description: t.description,
      status: t.status as FormTemplateStatus,
      latestVersion: latest?.number ?? null,
      unpublishedChanges: !latest || !same(parseDefinition(latest.definition), draft),
      fieldCount: allFields(draft).length,
      updatedAt: t.updatedAt.toISOString(),
    };
  }

  private versionSummary(
    v: { id: string; number: number; note: string | null; publishedAt: Date; publishedById: string | null; definition: unknown },
    people: Map<string, { id: string; fullName: string }>,
  ): FormVersionSummary {
    const by = v.publishedById ? people.get(v.publishedById) : undefined;
    return {
      id: v.id,
      number: v.number,
      note: v.note,
      publishedAt: v.publishedAt.toISOString(),
      publishedBy: by ? { id: by.id, fullName: by.fullName } : null,
      fieldCount: allFields(parseDefinition(v.definition)).length,
    };
  }

  private log(actor: Actor, action: string, id: string, data: Record<string, unknown>) {
    return this.audit.record({ actorId: actor.id, action, entityType: 'form_template', entityId: id, ip: actor.ip, data });
  }
}
