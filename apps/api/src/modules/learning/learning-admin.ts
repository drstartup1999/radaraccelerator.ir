import { BadRequestException, Body, Controller, Get, Headers, HttpCode, Injectable, Param, ParseUUIDPipe, Post, Put, Query, Req, Res, StreamableFile } from '@nestjs/common';
import { courseInfoSchema, courseLessonsSchema, libraryResourceSchema, type AdminCourseView, type AdminCoursesView, type LibraryView } from '@radar/contracts';
import type { Response } from 'express';
import type { z } from 'zod';
import { clientIp, CurrentUser, type RadarRequest, type SessionUser } from '../../core/http.js';
import { AccessService } from '../access/access.service.js';
import { RequireCapability } from '../access/capability.guard.js';
import { AuditService } from '../audit/audit.service.js';
import { sendStored } from '../files/send.js';
import { ProgramsService } from '../programs/programs.module.js';
import { LearningService } from './learning.service.js';

type Actor = { id: string; ip: string | null };

const rawBody = (req: RadarRequest) => {
  const body = (req as unknown as { body: unknown }).body;
  if (!Buffer.isBuffer(body)) throw new BadRequestException({ message: 'فایل دریافت نشد.', code: 'empty' });
  return body;
};

/**
 * Admin › Programs & activities › learning (Admin spec §4.3 C, §4.4; Files spec §6–7; 6.2a, P-45).
 * Reads need programs.view (the nav capability); every write needs programs.manage and is audited.
 */
@Injectable()
export class LearningAdminService {
  constructor(
    private readonly learning: LearningService,
    private readonly programs: ProgramsService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
  ) {}

  // ─── Library ───────────────────────────────────────────────────────────────

  async library(actorId: string): Promise<LibraryView> {
    const [l, editable] = await Promise.all([this.learning.library(), this.access.can(actorId, 'programs.manage')]);
    return { editable, ...l };
  }

  async upload(actor: Actor, input: { name: string; title: string; category: string; body: Buffer }): Promise<LibraryView> {
    await this.access.require(actor.id, 'programs.manage');
    const id = await this.learning.upload(actor.id, input);
    await this.audit.record({ actorId: actor.id, action: 'library.uploaded', entityType: 'library_resource', entityId: id, ip: actor.ip, data: { name: input.name, size: input.body.length } });
    return this.library(actor.id);
  }

  async update(actor: Actor, id: string, input: z.output<typeof libraryResourceSchema>): Promise<LibraryView> {
    await this.access.require(actor.id, 'programs.manage');
    const change = await this.learning.updateResource(id, input);
    await this.audit.record({ actorId: actor.id, action: 'library.updated', entityType: 'library_resource', entityId: id, ip: actor.ip, data: change });
    return this.library(actor.id);
  }

  async replace(actor: Actor, id: string, input: { name: string; body: Buffer }): Promise<LibraryView> {
    await this.access.require(actor.id, 'programs.manage');
    const change = await this.learning.replaceFile(actor.id, id, input);
    await this.audit.record({ actorId: actor.id, action: 'library.replaced', entityType: 'library_resource', entityId: id, ip: actor.ip, data: { before: change.before?.id ?? null, after: change.after.id, name: change.after.name } });
    return this.library(actor.id);
  }

  async archive(actor: Actor, id: string): Promise<LibraryView> {
    await this.access.require(actor.id, 'programs.manage');
    const change = await this.learning.archiveResource(id);
    await this.audit.record({ actorId: actor.id, action: 'library.archived', entityType: 'library_resource', entityId: id, ip: actor.ip, data: change });
    return this.library(actor.id);
  }

  // ─── Courses ───────────────────────────────────────────────────────────────

  async courses(actorId: string): Promise<AdminCoursesView> {
    const [courses, editable, programs] = await Promise.all([this.learning.courses((ids) => this.programs.titles(ids)), this.access.can(actorId, 'programs.manage'), this.programs.options()]);
    return { editable, courses, programs };
  }

  async course(actorId: string, id: string): Promise<AdminCourseView> {
    const options = await this.programs.options();
    const [c, editable] = await Promise.all([this.learning.course(id, options), this.access.can(actorId, 'programs.manage')]);
    // A program assigned earlier but no longer offered (e.g. archived) stays listed, so a save keeps it.
    const missing = c.programIds.filter((p) => !options.some((o) => o.id === p));
    const titles = missing.length ? await this.programs.titles(missing) : new Map<string, string>();
    const programs = [...options, ...missing.map((p) => ({ id: p, title: titles.get(p) ?? '—' }))];
    return { ...c, programs, editable };
  }

  private async checkPrograms(ids: string[]) {
    if (!ids.length) return;
    const titles = await this.programs.titles(ids);
    if (ids.some((p) => !titles.has(p))) throw new BadRequestException({ message: 'یکی از برنامه‌های انتخاب‌شده پیدا نشد.', fields: { programIds: 'پیدا نشد.' } });
  }

  async create(actor: Actor, input: z.output<typeof courseInfoSchema>): Promise<AdminCourseView> {
    await this.access.require(actor.id, 'programs.manage');
    await this.checkPrograms(input.programIds);
    const id = await this.learning.createCourse(input);
    await this.audit.record({ actorId: actor.id, action: 'course.created', entityType: 'course', entityId: id, ip: actor.ip, data: { title: input.title, status: input.status, programIds: input.programIds } });
    return this.course(actor.id, id);
  }

  async updateInfo(actor: Actor, id: string, input: z.output<typeof courseInfoSchema>): Promise<AdminCourseView> {
    await this.access.require(actor.id, 'programs.manage');
    await this.checkPrograms(input.programIds);
    const change = await this.learning.updateCourse(id, input);
    await this.audit.record({ actorId: actor.id, action: 'course.updated', entityType: 'course', entityId: id, ip: actor.ip, data: change });
    return this.course(actor.id, id);
  }

  async saveLessons(actor: Actor, id: string, input: z.output<typeof courseLessonsSchema>): Promise<AdminCourseView> {
    await this.access.require(actor.id, 'programs.manage');
    const change = await this.learning.saveLessons(id, input.lessons, input.version);
    await this.audit.record({ actorId: actor.id, action: 'course.lessons_updated', entityType: 'course', entityId: id, ip: actor.ip, data: change });
    return this.course(actor.id, id);
  }
}

const actor = (user: SessionUser, req: RadarRequest): Actor => ({ id: user.id, ip: clientIp(req) });

@Controller('admin/learning')
@RequireCapability('admin.programs')
export class LearningAdminController {
  constructor(
    private readonly service: LearningAdminService,
    private readonly learning: LearningService,
  ) {}

  @Get('library')
  library(@CurrentUser() user: SessionUser): Promise<LibraryView> {
    return this.service.library(user.id);
  }

  /** Raw file body (application/octet-stream); name, title and category in the query string. Videos up to VIDEO_MAX_MB. */
  @Post('library')
  upload(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Query('name') name: string, @Query('title') title: string, @Query('category') category: string): Promise<LibraryView> {
    return this.service.upload(actor(user, req), { name: String(name ?? 'file'), title: String(title ?? ''), category: String(category ?? ''), body: rawBody(req) });
  }

  @Put('library/:id')
  update(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: libraryResourceSchema }) body: z.output<typeof libraryResourceSchema>): Promise<LibraryView> {
    return this.service.update(actor(user, req), id, body);
  }

  @Post('library/:id/file')
  replace(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Query('name') name: string): Promise<LibraryView> {
    return this.service.replace(actor(user, req), id, { name: String(name ?? 'file'), body: rawBody(req) });
  }

  @Post('library/:id/archive')
  @HttpCode(200)
  archive(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string): Promise<LibraryView> {
    return this.service.archive(actor(user, req), id);
  }

  @Get('library/:id/file')
  async file(@Param('id', ParseUUIDPipe) id: string, @Headers('range') range: string | undefined, @Res({ passthrough: true }) res: Response): Promise<StreamableFile> {
    return sendStored(res, await this.learning.openLibraryFile(id, range));
  }

  @Get('courses')
  courses(@CurrentUser() user: SessionUser): Promise<AdminCoursesView> {
    return this.service.courses(user.id);
  }

  @Post('courses')
  create(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Body({ schema: courseInfoSchema }) body: z.output<typeof courseInfoSchema>): Promise<AdminCourseView> {
    return this.service.create(actor(user, req), body);
  }

  @Get('courses/:id')
  course(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string): Promise<AdminCourseView> {
    return this.service.course(user.id, id);
  }

  @Put('courses/:id')
  updateInfo(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: courseInfoSchema }) body: z.output<typeof courseInfoSchema>): Promise<AdminCourseView> {
    return this.service.updateInfo(actor(user, req), id, body);
  }

  @Put('courses/:id/lessons')
  saveLessons(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: courseLessonsSchema }) body: z.output<typeof courseLessonsSchema>): Promise<AdminCourseView> {
    return this.service.saveLessons(actor(user, req), id, body);
  }
}
