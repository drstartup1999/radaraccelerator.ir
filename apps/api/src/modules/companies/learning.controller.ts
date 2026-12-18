import { Body, Controller, Get, Headers, HttpCode, Param, ParseUUIDPipe, Post, Req, Res, StreamableFile } from '@nestjs/common';
import { quizAnswerSchema, type CompanyCourseView, type CompanyLearningView, type CompanyLessonView, type CompanyResourcesView, type StaffLearningView } from '@radar/contracts';
import type { z } from 'zod';
import type { Response } from 'express';
import { clientIp, CurrentUser, type RadarRequest, type SessionUser } from '../../core/http.js';
import { RequireCapability } from '../access/capability.guard.js';
import { sendStored } from '../files/send.js';
import { CompanyLearningService } from './learning.service.js';

/**
 * Company workspace › Program & Learning › learning center (Company spec §13.3 B/C, P-45). The course list is a preview
 * before acceptance; courses, lessons and files need an accepted company, and marking progress needs an active one.
 */
@Controller('workspace/company/learning')
export class CompanyLearningController {
  constructor(private readonly learning: CompanyLearningService) {}

  @RequireCapability('company.learning', 'preview')
  @Get()
  view(@CurrentUser() user: SessionUser): Promise<CompanyLearningView> {
    return this.learning.view(user.id);
  }

  @RequireCapability('company.learning', 'archived')
  @Get('resources')
  resources(@CurrentUser() user: SessionUser): Promise<CompanyResourcesView> {
    return this.learning.resources(user.id);
  }

  /** Library file of a course the company sees; videos answer byte ranges so the player can seek. */
  // A course bought outside the program opens at any level (P-57); the service decides per course.
  @RequireCapability('company.learning', 'preview')
  @Get('resources/:id/file')
  async file(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string, @Headers('range') range: string | undefined, @Res({ passthrough: true }) res: Response): Promise<StreamableFile> {
    return sendStored(res, await this.learning.file(user.id, id, range));
  }

  // A course bought outside the program opens at any level (P-57); the service decides per course.
  @RequireCapability('company.learning', 'preview')
  @Get('courses/:courseId')
  course(@CurrentUser() user: SessionUser, @Param('courseId', ParseUUIDPipe) courseId: string): Promise<CompanyCourseView> {
    return this.learning.course(user.id, courseId);
  }

  // A course bought outside the program opens at any level (P-57); the service decides per course.
  @RequireCapability('company.learning', 'preview')
  @Get('courses/:courseId/lessons/:lessonId')
  lesson(@CurrentUser() user: SessionUser, @Param('courseId', ParseUUIDPipe) courseId: string, @Param('lessonId', ParseUUIDPipe) lessonId: string): Promise<CompanyLessonView> {
    return this.learning.lesson(user.id, courseId, lessonId);
  }

  @RequireCapability('company.learning', 'preview')
  @Post('courses/:courseId/lessons/:lessonId/complete')
  @HttpCode(200)
  complete(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('courseId', ParseUUIDPipe) courseId: string, @Param('lessonId', ParseUUIDPipe) lessonId: string): Promise<CompanyLessonView> {
    return this.learning.complete({ id: user.id, ip: clientIp(req) }, courseId, lessonId);
  }

  /** End-of-lesson quiz attempt (P-46); passing marks the lesson done. */
  @RequireCapability('company.learning', 'preview')
  @Post('courses/:courseId/lessons/:lessonId/quiz')
  @HttpCode(200)
  quiz(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('courseId', ParseUUIDPipe) courseId: string, @Param('lessonId', ParseUUIDPipe) lessonId: string, @Body({ schema: quizAnswerSchema }) body: z.output<typeof quizAnswerSchema>): Promise<CompanyLessonView> {
    return this.learning.attempt({ id: user.id, ip: clientIp(req) }, courseId, lessonId, body.answers);
  }
}

/** Coach workspace › Monitoring › learning progress of one company (P-46). */
@Controller('coach/monitoring/:companyId/learning')
@RequireCapability('coach.monitoring')
export class CoachLearningController {
  constructor(private readonly learning: CompanyLearningService) {}

  @Get()
  view(@CurrentUser() user: SessionUser, @Param('companyId', ParseUUIDPipe) companyId: string): Promise<StaffLearningView> {
    return this.learning.staff(user.id, companyId);
  }
}
