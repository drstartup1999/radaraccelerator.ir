import { Injectable } from '@nestjs/common';
import { allFields, formDefinitionSchema, scoreFields, type FormDefinition, type FormPurpose, type StageFormChoice, type StageFormRef } from '@radar/contracts';
import { PrismaService } from '../../core/prisma.service.js';

const parse = (raw: unknown): FormDefinition | null => {
  const r = formDefinitionSchema.safeParse(raw);
  return r.success ? r.data : null;
};
const facts = (d: FormDefinition | null) => ({ scale: d?.scoring ?? { min: 1, max: 5 }, criteria: d ? scoreFields(d).length : 0, questions: d ? allFields(d).length : 0 });

/** Public service of the forms module: published versions other modules may reference. */
@Injectable()
export class FormsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Active templates that have at least one published version, with their newest version. */
  async choices(): Promise<StageFormChoice[]> {
    const rows = await this.prisma.client.formTemplate.findMany({
      where: { status: 'active', versions: { some: {} } },
      include: { versions: { orderBy: { number: 'desc' }, take: 1 } },
      orderBy: { name: 'asc' },
      take: 300,
    });
    return rows.map((t) => {
      const v = t.versions[0]!;
      return { templateId: t.id, name: t.name, purpose: t.purpose as FormPurpose, latest: { versionId: v.id, number: v.number, ...facts(parse(v.definition)) } };
    });
  }

  /** Published versions by id, with their template and its newest version. Unknown ids are left out. */
  async refs(versionIds: string[]): Promise<Map<string, StageFormRef>> {
    const ids = [...new Set(versionIds)];
    if (!ids.length) return new Map();
    const rows = await this.prisma.client.formVersion.findMany({
      where: { id: { in: ids } },
      include: { template: { include: { versions: { orderBy: { number: 'desc' }, take: 1, select: { id: true, number: true } } } } },
    });
    return new Map(
      rows.map((v) => {
        const latest = v.template.versions[0]!;
        return [v.id, { versionId: v.id, templateId: v.templateId, templateName: v.template.name, number: v.number, latestNumber: latest.number, latestVersionId: latest.id, ...facts(parse(v.definition)) }];
      }),
    );
  }

  /** The purpose of each known published version's template. */
  async purposes(versionIds: string[]): Promise<Map<string, FormPurpose>> {
    const ids = [...new Set(versionIds)];
    if (!ids.length) return new Map();
    const rows = await this.prisma.client.formVersion.findMany({ where: { id: { in: ids } }, select: { id: true, template: { select: { purpose: true } } } });
    return new Map(rows.map((r) => [r.id, r.template.purpose as FormPurpose]));
  }

  /** One published version with its template name, for the places that render it. Null when unknown or invalid. */
  async version(versionId: string): Promise<{ id: string; name: string; number: number; definition: FormDefinition } | null> {
    const v = await this.prisma.client.formVersion.findUnique({ where: { id: versionId }, include: { template: { select: { name: true } } } });
    const definition = v ? parse(v.definition) : null;
    return v && definition ? { id: v.id, name: v.template.name, number: v.number, definition } : null;
  }
}
