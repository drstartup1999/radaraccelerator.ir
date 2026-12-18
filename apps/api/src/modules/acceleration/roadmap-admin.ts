import { BadRequestException, Body, Controller, Get, Injectable, NotFoundException, Param, ParseUUIDPipe, Put, Req } from '@nestjs/common';
import { programRoadmapSchema, type ProgramRoadmapView, type TemplatePhase } from '@radar/contracts';
import type { z } from 'zod';
import { clientIp, CurrentUser, type RadarRequest, type SessionUser } from '../../core/http.js';
import { AccessService } from '../access/access.service.js';
import { RequireCapability } from '../access/capability.guard.js';
import { AuditService } from '../audit/audit.service.js';
import { ProgramsService } from '../programs/programs.module.js';
import { RoadmapService } from './roadmap.service.js';

type Actor = { id: string; ip: string | null };

/** Admin › Programs › roadmap template (Admin spec §4.3 D, P-42). Reads need programs.view, writes programs.manage. */
@Injectable()
export class RoadmapAdminService {
  constructor(
    private readonly roadmaps: RoadmapService,
    private readonly programs: ProgramsService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
  ) {}

  async view(actorId: string, programId: string): Promise<ProgramRoadmapView> {
    const [program, brief] = await Promise.all([this.programs.adminSummary(programId), this.programs.brief(programId)]);
    if (!program || !brief) throw new NotFoundException('این برنامه پیدا نشد.');
    const [{ phases, version }, canManage, companyRoadmaps] = await Promise.all([this.roadmaps.template(programId), this.access.can(actorId, 'programs.manage'), this.roadmaps.companyRoadmapCount(programId)]);
    return { programId, programTitle: program.title, programStartsOn: brief.startsOn, programEndsOn: brief.endsOn, editable: canManage && program.status !== 'archived', version, phases, companyRoadmaps };
  }

  async save(actor: Actor, programId: string, phases: TemplatePhase[], version: string): Promise<ProgramRoadmapView> {
    await this.access.require(actor.id, 'programs.manage');
    const program = await this.programs.adminSummary(programId);
    if (!program) throw new NotFoundException('این برنامه پیدا نشد.');
    if (program.status === 'archived') throw new BadRequestException('برنامه‌ی بایگانی‌شده فقط‌خواندنی است. برای ویرایش، اول آن را از بایگانی خارج کنید.');
    const before = await this.roadmaps.template(programId);
    await this.roadmaps.saveTemplate(programId, phases, version);
    await this.audit.record({ actorId: actor.id, action: 'program.roadmap_updated', entityType: 'program', entityId: programId, ip: actor.ip, data: { before: before.phases, after: phases } });
    return this.view(actor.id, programId);
  }
}

@Controller('admin/programs/:id/roadmap')
@RequireCapability('admin.programs')
export class RoadmapAdminController {
  constructor(private readonly roadmap: RoadmapAdminService) {}

  @Get()
  view(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string): Promise<ProgramRoadmapView> {
    return this.roadmap.view(user.id, id);
  }

  @Put()
  save(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: programRoadmapSchema }) body: z.output<typeof programRoadmapSchema>): Promise<ProgramRoadmapView> {
    return this.roadmap.save({ id: user.id, ip: clientIp(req) }, id, body.phases, body.version);
  }
}
