import { BadRequestException, Body, Controller, Get, Injectable, NotFoundException, Param, ParseUUIDPipe, Put, Req } from '@nestjs/common';
import { programTasksSchema, type ProgramTasksView } from '@radar/contracts';
import type { z } from 'zod';
import { clientIp, CurrentUser, type RadarRequest, type SessionUser } from '../../core/http.js';
import { AccessService } from '../access/access.service.js';
import { RequireCapability } from '../access/capability.guard.js';
import { AuditService } from '../audit/audit.service.js';
import { ProgramsService } from '../programs/programs.module.js';
import { TaskService } from './task.service.js';

type Actor = { id: string; ip: string | null };

/** Admin › Programs › predefined program tasks (Admin spec §4.3 D, P-43). Reads need programs.view, writes programs.manage. */
@Injectable()
export class ProgramTasksAdminService {
  constructor(
    private readonly tasks: TaskService,
    private readonly programs: ProgramsService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
  ) {}

  async view(actorId: string, programId: string): Promise<ProgramTasksView> {
    const program = await this.programs.adminSummary(programId);
    if (!program) throw new NotFoundException('این برنامه پیدا نشد.');
    const [{ tasks, version }, canManage] = await Promise.all([this.tasks.programTasks(programId), this.access.can(actorId, 'programs.manage')]);
    return { programId, programTitle: program.title, editable: canManage && program.status !== 'archived', version, tasks };
  }

  async save(actor: Actor, programId: string, input: z.output<typeof programTasksSchema>): Promise<ProgramTasksView> {
    await this.access.require(actor.id, 'programs.manage');
    const program = await this.programs.adminSummary(programId);
    if (!program) throw new NotFoundException('این برنامه پیدا نشد.');
    if (program.status === 'archived') throw new BadRequestException('برنامه‌ی بایگانی‌شده فقط‌خواندنی است. برای ویرایش، اول آن را از بایگانی خارج کنید.');
    const before = await this.tasks.programTasks(programId);
    await this.tasks.saveProgramTasks(programId, input.tasks, input.version);
    await this.audit.record({
      actorId: actor.id,
      action: 'program.tasks_updated',
      entityType: 'program',
      entityId: programId,
      ip: actor.ip,
      data: { before: before.tasks.map(({ assigned: _a, ...t }) => t), after: input.tasks },
    });
    return this.view(actor.id, programId);
  }
}

@Controller('admin/programs/:id/tasks')
@RequireCapability('admin.programs')
export class ProgramTasksAdminController {
  constructor(private readonly service: ProgramTasksAdminService) {}

  @Get()
  view(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string): Promise<ProgramTasksView> {
    return this.service.view(user.id, id);
  }

  @Put()
  save(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: programTasksSchema }) body: z.output<typeof programTasksSchema>): Promise<ProgramTasksView> {
    return this.service.save({ id: user.id, ip: clientIp(req) }, id, body);
  }
}
