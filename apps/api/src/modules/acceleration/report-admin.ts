import { BadRequestException, Body, Controller, Get, Injectable, NotFoundException, Param, ParseUUIDPipe, Put, Req } from '@nestjs/common';
import { programReportsSchema, type ProgramReportsView } from '@radar/contracts';
import type { z } from 'zod';
import { clientIp, CurrentUser, type RadarRequest, type SessionUser } from '../../core/http.js';
import { AccessService } from '../access/access.service.js';
import { RequireCapability } from '../access/capability.guard.js';
import { AuditService } from '../audit/audit.service.js';
import { ProgramsService } from '../programs/programs.module.js';
import { ReportService } from './report.service.js';

type Actor = { id: string; ip: string | null };

/** Admin › Programs › reporting activities and reminders (Admin spec §4.6, P-44). Reads need programs.view, writes programs.manage. */
@Injectable()
export class ProgramReportsAdminService {
  constructor(
    private readonly reports: ReportService,
    private readonly programs: ProgramsService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
  ) {}

  async view(actorId: string, programId: string): Promise<ProgramReportsView> {
    const program = await this.programs.adminSummary(programId);
    if (!program) throw new NotFoundException('این برنامه پیدا نشد.');
    const [{ activities, version, forms }, canManage] = await Promise.all([this.reports.activities(programId), this.access.can(actorId, 'programs.manage')]);
    return { programId, programTitle: program.title, editable: canManage && program.status !== 'archived', version, activities, forms };
  }

  async save(actor: Actor, programId: string, input: z.output<typeof programReportsSchema>): Promise<ProgramReportsView> {
    await this.access.require(actor.id, 'programs.manage');
    const program = await this.programs.adminSummary(programId);
    if (!program) throw new NotFoundException('این برنامه پیدا نشد.');
    if (program.status === 'archived') throw new BadRequestException('برنامه‌ی بایگانی‌شده فقط‌خواندنی است. برای ویرایش، اول آن را از بایگانی خارج کنید.');
    const before = await this.reports.activities(programId);
    await this.reports.saveActivities(programId, input.activities, input.version);
    await this.audit.record({
      actorId: actor.id,
      action: 'program.reports_updated',
      entityType: 'program',
      entityId: programId,
      ip: actor.ip,
      data: { before: before.activities.map(({ form: _f, periods: _p, reports: _r, ...a }) => a), after: input.activities },
    });
    return this.view(actor.id, programId);
  }
}

@Controller('admin/programs/:id/reports')
@RequireCapability('admin.programs')
export class ProgramReportsAdminController {
  constructor(private readonly service: ProgramReportsAdminService) {}

  @Get()
  view(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string): Promise<ProgramReportsView> {
    return this.service.view(user.id, id);
  }

  @Put()
  save(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: programReportsSchema }) body: z.output<typeof programReportsSchema>): Promise<ProgramReportsView> {
    return this.service.save({ id: user.id, ip: clientIp(req) }, id, body);
  }
}
