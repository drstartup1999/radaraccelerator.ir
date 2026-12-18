import { ForbiddenException, Injectable } from '@nestjs/common';
import { COMPANY_DOC_KINDS, COMPANY_DOC_MAX_MB, WORKSPACE_BASE_PATH, type CompanyDocument, type CompanyDocumentsView, type FileMeta } from '@radar/contracts';
import { REPORT_FILE_PURPOSE, ReportService } from '../acceleration/report.service.js';
import { TASK_RESOURCE_PURPOSE, TASK_SUBMISSION_PURPOSE, TaskService } from '../acceleration/task.service.js';
import { AccessService } from '../access/access.service.js';
import { ApplicationsService } from '../admission/applications.service.js';
import { AuditService } from '../audit/audit.service.js';
import { FilesService } from '../files/files.service.js';
import { UserDirectoryService } from '../identity/user-directory.service.js';
import { ProgramsService } from '../programs/programs.module.js';
import { CompanyWorkspaceService } from './company-workspace.service.js';

type Actor = { id: string; ip: string | null };
const APPLICATION_HREF = `${WORKSPACE_BASE_PATH.company}/company/application`;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Ids that appear anywhere in a draft's answers (file answers are arrays of ids). */
function idsIn(answers: unknown): Set<string> {
  const out = new Set<string>();
  if (answers && typeof answers === 'object') {
    for (const v of Object.values(answers as Record<string, unknown>)) {
      if (Array.isArray(v)) for (const x of v) if (typeof x === 'string' && UUID.test(x)) out.add(x);
    }
  }
  return out;
}

/**
 * Company workspace › Company documents (Company spec §13.2 E, P-36). One list of the company's files:
 * general documents uploaded here, and files of its admission applications, each shown with the record it
 * belongs to instead of a second copy. Files belong to the company, so every active member sees them.
 */
@Injectable()
export class CompanyDocumentsService {
  constructor(
    private readonly access: AccessService,
    private readonly company: CompanyWorkspaceService,
    private readonly applications: ApplicationsService,
    private readonly programs: ProgramsService,
    private readonly users: UserDirectoryService,
    private readonly files: FilesService,
    private readonly audit: AuditService,
    private readonly tasks: TaskService,
    private readonly reports: ReportService,
  ) {}

  private async who(userId: string) {
    const m = await this.company.membership(userId);
    const { ctx } = await this.access.context(userId, 'company');
    return { m, canUpload: (ctx.lifecycle ?? 'registered') !== 'graduated' };
  }

  async view(userId: string): Promise<CompanyDocumentsView> {
    const { m, canUpload } = await this.who(userId);
    const documents = await this.documentsOf(m.companyId, { viewerId: userId, isOwner: m.memberRole === 'owner', canUpload, includeDraft: true });
    return { documents, canUpload };
  }

  /**
   * The company's documents as one list. Staff read it without drafts (a draft is the company's own until
   * it is sent) and without delete rights (P-36, P-37).
   */
  async documentsOf(companyId: string, opts: { viewerId: string; isOwner: boolean; canUpload: boolean; includeDraft: boolean }): Promise<CompanyDocument[]> {
    const userId = opts.viewerId;
    const canUpload = opts.canUpload;
    const owner = { type: 'company' as const, id: companyId };
    const [all, apps] = await Promise.all([this.files.list(owner), this.applications.forCompany(companyId)]);
    const appById = new Map(apps.map((a) => [a.id, a]));
    const draft = opts.includeDraft ? apps.find((a) => a.status === 'draft') : undefined;
    const inDraft = idsIn(draft?.answers);
    const [titles, uploaders] = await Promise.all([
      this.programs.titles(apps.map((a) => a.programId)),
      this.users.basics(all.map((f) => f.uploadedById)),
    ]);
    const label = (programId: string) => `درخواست «${titles.get(programId) ?? 'برنامه'}»`;
    const taskOf = await this.tasks.titlesOfLinked(all.filter((f) => f.purpose === TASK_RESOURCE_PURPOSE || f.purpose === TASK_SUBMISSION_PURPOSE).flatMap((f) => (f.linked ? [f.linked] : [])));
    const reportOf = await this.reports.titlesOfLinked(all.filter((f) => f.purpose === REPORT_FILE_PURPOSE).flatMap((f) => (f.linked ? [f.linked] : [])));

    const documents: CompanyDocument[] = [];
    for (const f of all) {
      const base = { id: f.id, name: f.name, kind: f.kind, size: f.size, createdAt: f.createdAt, uploadedBy: uploaders.get(f.uploadedById)?.fullName ?? null };
      if (f.purpose === 'company') {
        documents.push({ ...base, source: 'company', record: null, canDelete: canUpload && !f.linked && (f.uploadedById === userId || opts.isOwner) });
      } else if (f.purpose === 'condition') {
        // Evidence sent for a condition of a conditional admission; unsent uploads are not shown.
        if (f.linked?.type === 'admission_condition') documents.push({ ...base, source: 'condition', record: { label: 'شرط پذیرش مشروط', href: `${APPLICATION_HREF}#decision` }, canDelete: false });
      } else if (f.purpose === TASK_RESOURCE_PURPOSE || f.purpose === TASK_SUBMISSION_PURPOSE) {
        // Files of a task (the coach's attachments and the company's submissions); unsent uploads are not shown.
        const t = f.linked ? taskOf.get(f.linked.id) : undefined;
        if (t) documents.push({ ...base, source: 'task', record: { label: `وظیفه‌ی «${t.title}»`, href: `${WORKSPACE_BASE_PATH.company}/tasks/${t.taskId}` }, canDelete: false });
      } else if (f.purpose === REPORT_FILE_PURPOSE) {
        // Files of a sent report; drafts and unsent uploads are not shown.
        const r = f.linked ? reportOf.get(f.linked.id) : undefined;
        if (r) documents.push({ ...base, source: 'report', record: { label: `گزارش «${r.title}»`, href: `${WORKSPACE_BASE_PATH.company}/tasks/reports/${r.key}` }, canDelete: false });
      } else if (f.purpose === 'application') {
        const app = f.linked?.type === 'application' ? appById.get(f.linked.id) : undefined;
        if (app) documents.push({ ...base, source: 'application', record: { label: label(app.programId), href: APPLICATION_HREF }, canDelete: false });
        // An unlinked application file counts only while the draft still uses it; otherwise it was replaced.
        else if (!f.linked && draft && inDraft.has(f.id)) documents.push({ ...base, source: 'draft', record: { label: label(draft.programId), href: APPLICATION_HREF }, canDelete: false });
      }
    }
    return documents;
  }

  async upload(actor: Actor, input: { name: string; body: Buffer }): Promise<FileMeta> {
    const { m, canUpload } = await this.who(actor.id);
    if (!canUpload) throw new ForbiddenException('بعد از پایان برنامه مدرک تازه‌ای اضافه نمی‌شود.');
    const meta = await this.files.store({ owner: { type: 'company', id: m.companyId }, purpose: 'company', name: input.name, body: input.body, kinds: COMPANY_DOC_KINDS, maxMb: COMPANY_DOC_MAX_MB, actorId: actor.id });
    await this.audit.record({ actorId: actor.id, action: 'company.document.uploaded', entityType: 'company', entityId: m.companyId, ip: actor.ip, data: { fileId: meta.id, name: meta.name, size: meta.size } });
    return meta;
  }

  async remove(actor: Actor, fileId: string): Promise<CompanyDocumentsView> {
    const view = await this.view(actor.id);
    const doc = view.documents.find((d) => d.id === fileId);
    const { m } = await this.who(actor.id);
    if (!doc?.canDelete) throw new ForbiddenException('این مدرک را نمی‌توانید حذف کنید.');
    await this.files.remove({ type: 'company', id: m.companyId }, fileId);
    await this.audit.record({ actorId: actor.id, action: 'company.document.deleted', entityType: 'company', entityId: m.companyId, ip: actor.ip, data: { fileId, name: doc.name } });
    return this.view(actor.id);
  }
}
