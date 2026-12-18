import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query, Req } from '@nestjs/common';
import {
  CONVERSATION_STATUSES,
  conversationMessageSchema,
  conversationStartSchema,
  conversationStatusSchema,
  type CompanyCoachView,
  type ConversationRow,
  type ConversationStatus,
  type ConversationView,
  MENTORSHIP_STATUSES,
  mentorProfileSchema,
  mentorshipDecisionSchema,
  mentorshipRecommendSchema,
  mentorshipReportSchema,
  mentorshipRequestSchema,
  mentorshipSessionSchema,
  type CompanyMentorshipView,
  type MentorCard,
  type MentorProfileView,
  type MentorshipRequestRow,
  type MentorshipRequestView,
  type MentorshipStatus,
  type MentorshipSummary,
} from '@radar/contracts';
import type { z } from 'zod';
import { clientIp, CurrentUser, type RadarRequest, type SessionUser } from '../../core/http.js';
import { RequireCapability } from '../access/capability.guard.js';
import { CompaniesService } from '../companies/companies.service.js';
import { ConversationsService } from './conversations.service.js';
import { MentorshipService } from './mentorship.service.js';

const actor = (user: SessionUser, req: RadarRequest) => ({ id: user.id, ip: clientIp(req) });
const statusOf = (s?: string): MentorshipStatus | undefined => ((MENTORSHIP_STATUSES as readonly string[]).includes(s ?? '') ? (s as MentorshipStatus) : undefined);

/** Company › Communication & mentoring › mentors and mentorship requests (Company §13.5 C, D, F). */
@Controller('workspace/company/mentorship')
export class CompanyMentorshipController {
  constructor(private readonly mentorship: MentorshipService) {}

  @RequireCapability('company.communication', 'limited')
  @Get()
  view(@CurrentUser() user: SessionUser): Promise<CompanyMentorshipView> {
    return this.mentorship.companyView(user.id);
  }

  @RequireCapability('company.communication')
  @Post('requests')
  request(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Body({ schema: mentorshipRequestSchema }) body: z.output<typeof mentorshipRequestSchema>): Promise<MentorshipRequestView> {
    return this.mentorship.request(actor(user, req), body);
  }

  @RequireCapability('company.communication', 'limited')
  @Get('requests/:id')
  async detail(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string): Promise<MentorshipRequestView> {
    return this.mentorship.detail(await this.mentorship.companyViewer(user.id), id);
  }
}

/** Mentor › Companies & assignments, Mentorship & sessions, profile (Mentor §3.2, §3.3, §4). Mentors only. */
@Controller('mentor/mentorship')
export class MentorMentorshipController {
  constructor(private readonly mentorship: MentorshipService) {}

  @RequireCapability('mentor.sessions')
  @Get('profile')
  profile(@CurrentUser() user: SessionUser): Promise<MentorProfileView | null> {
    return this.mentorship.profile(user.id);
  }

  @RequireCapability('mentor.sessions')
  @Put('profile')
  saveProfile(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Body({ schema: mentorProfileSchema }) body: z.output<typeof mentorProfileSchema>): Promise<MentorProfileView> {
    return this.mentorship.saveProfile(actor(user, req), body);
  }

  @RequireCapability('mentor.sessions')
  @Get('summary')
  summary(@CurrentUser() user: SessionUser): Promise<MentorshipSummary> {
    return this.mentorship.summary(user.id);
  }

  @RequireCapability('mentor.sessions')
  @Get('requests')
  async list(@CurrentUser() user: SessionUser, @Query('status') status?: string): Promise<MentorshipRequestRow[]> {
    return this.mentorship.list(await this.mentorship.mentorViewer(user.id), statusOf(status));
  }

  @RequireCapability('mentor.companies')
  @Get('companies')
  async companies(@CurrentUser() user: SessionUser): Promise<MentorshipRequestRow[]> {
    return this.mentorship.list(await this.mentorship.mentorViewer(user.id), 'approved');
  }

  @RequireCapability('mentor.sessions')
  @Get('requests/:id')
  async detail(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.mentorship.mentorCompany(await this.mentorship.mentorViewer(user.id), id);
  }

  @RequireCapability('mentor.sessions')
  @Post('requests/:id/decision')
  @HttpCode(200)
  async decide(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: mentorshipDecisionSchema }) body: z.output<typeof mentorshipDecisionSchema>): Promise<MentorshipRequestView> {
    return this.mentorship.decide(await this.mentorship.mentorViewer(user.id), actor(user, req), id, body);
  }

  @RequireCapability('mentor.sessions')
  @Post('requests/:id/sessions')
  async schedule(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: mentorshipSessionSchema }) body: z.output<typeof mentorshipSessionSchema>): Promise<MentorshipRequestView> {
    return this.mentorship.schedule(await this.mentorship.mentorViewer(user.id), actor(user, req), id, body);
  }

  @RequireCapability('mentor.sessions')
  @Put('requests/:id/sessions/:eventId/report')
  async report(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Param('eventId', ParseUUIDPipe) eventId: string, @Body({ schema: mentorshipReportSchema }) body: z.output<typeof mentorshipReportSchema>): Promise<MentorshipRequestView> {
    return this.mentorship.saveReport(await this.mentorship.mentorViewer(user.id), actor(user, req), id, eventId, body);
  }
}

/** Coach › Meetings & coordination › mentorship coordination (Coach §3.5 B). */
@Controller('coach/mentorship')
@RequireCapability('coach.meetings')
export class CoachMentorshipController {
  constructor(
    private readonly mentorship: MentorshipService,
    private readonly companies: CompaniesService,
  ) {}

  @Get('requests')
  async list(@CurrentUser() user: SessionUser, @Query('status') status?: string): Promise<MentorshipRequestRow[]> {
    return this.mentorship.list(await this.mentorship.coachViewer(user.id), statusOf(status));
  }

  @Get('mentors')
  async mentors(@CurrentUser() user: SessionUser): Promise<MentorCard[]> {
    return this.mentorship.directory((await this.mentorship.coachViewer(user.id)).programIds);
  }

  /** Companies taking part in the coach's programs, for a new recommendation. */
  @Get('companies')
  async companiesList(@CurrentUser() user: SessionUser): Promise<{ id: string; name: string; programId: string }[]> {
    return this.companies.participants((await this.mentorship.coachViewer(user.id)).programIds);
  }

  @Post('recommendations')
  recommendNew(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Body({ schema: mentorshipRecommendSchema }) body: z.output<typeof mentorshipRecommendSchema>): Promise<MentorshipRequestView> {
    return this.mentorship.recommend(actor(user, req), body);
  }

  @Get('requests/:id')
  async detail(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string): Promise<MentorshipRequestView> {
    return this.mentorship.detail(await this.mentorship.coachViewer(user.id), id);
  }

  @Post('requests/:id/recommend')
  @HttpCode(200)
  recommend(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: mentorshipRecommendSchema }) body: z.output<typeof mentorshipRecommendSchema>): Promise<MentorshipRequestView> {
    return this.mentorship.recommend(actor(user, req), { ...body, requestId: id });
  }

  @Post('requests/:id/decision')
  @HttpCode(200)
  async decide(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: mentorshipDecisionSchema }) body: z.output<typeof mentorshipDecisionSchema>): Promise<MentorshipRequestView> {
    return this.mentorship.decide(await this.mentorship.coachViewer(user.id), actor(user, req), id, body);
  }

  @Post('requests/:id/sessions')
  async schedule(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: mentorshipSessionSchema }) body: z.output<typeof mentorshipSessionSchema>): Promise<MentorshipRequestView> {
    return this.mentorship.schedule(await this.mentorship.coachViewer(user.id), actor(user, req), id, body);
  }
}

const filterOf = (s?: string): 'awaiting' | ConversationStatus | undefined => (s === 'awaiting' || (CONVERSATION_STATUSES as readonly string[]).includes(s ?? '') ? (s as 'awaiting' | ConversationStatus) : undefined);

/** Company › Communication & mentoring › coaches and conversations (Company §13.5 A, B; P-51). */
@Controller('workspace/company/coach')
export class CompanyCoachController {
  constructor(private readonly conversations: ConversationsService) {}

  @RequireCapability('company.communication', 'limited')
  @Get()
  async view(@CurrentUser() user: SessionUser): Promise<CompanyCoachView> {
    return this.conversations.companyCoaches(await this.conversations.companyViewer(user.id));
  }

  @RequireCapability('company.communication')
  @Post('conversations')
  async start(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Body({ schema: conversationStartSchema }) body: z.output<typeof conversationStartSchema>): Promise<ConversationView> {
    return this.conversations.start(await this.conversations.companyViewer(user.id), actor(user, req), { subject: body.subject, body: body.body });
  }

  @RequireCapability('company.communication', 'limited')
  @Get('conversations/:id')
  async detail(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string): Promise<ConversationView> {
    return this.conversations.detail(await this.conversations.companyViewer(user.id), id);
  }

  @RequireCapability('company.communication')
  @Post('conversations/:id/messages')
  @HttpCode(200)
  async post(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: conversationMessageSchema }) body: z.output<typeof conversationMessageSchema>): Promise<ConversationView> {
    return this.conversations.post(await this.conversations.companyViewer(user.id), actor(user, req), id, body.body);
  }
}

/** Coach › Meetings & coordination › conversations with companies, and the coach's professional profile (Coach §3.5 D). */
@Controller('coach/conversations')
@RequireCapability('coach.meetings')
export class CoachConversationsController {
  constructor(
    private readonly conversations: ConversationsService,
    private readonly mentorship: MentorshipService,
  ) {}

  @Get()
  async list(@CurrentUser() user: SessionUser, @Query('filter') filter?: string, @Query('company') company?: string): Promise<ConversationRow[]> {
    return this.conversations.list(await this.conversations.coachViewer(user.id), filterOf(filter), company && /^[0-9a-f-]{36}$/i.test(company) ? company : undefined);
  }

  @Get('awaiting')
  async awaiting(@CurrentUser() user: SessionUser): Promise<{ count: number }> {
    return { count: await this.conversations.awaiting(await this.conversations.coachViewer(user.id)) };
  }

  @Get('profile')
  profile(@CurrentUser() user: SessionUser): Promise<MentorProfileView | null> {
    return this.mentorship.profile(user.id);
  }

  @Put('profile')
  saveProfile(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Body({ schema: mentorProfileSchema }) body: z.output<typeof mentorProfileSchema>): Promise<MentorProfileView> {
    return this.mentorship.saveProfile(actor(user, req), body);
  }

  @Post()
  async start(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Body({ schema: conversationStartSchema }) body: z.output<typeof conversationStartSchema>): Promise<ConversationView> {
    return this.conversations.start(await this.conversations.coachViewer(user.id), actor(user, req), body);
  }

  @Get(':id')
  async detail(@CurrentUser() user: SessionUser, @Param('id', ParseUUIDPipe) id: string): Promise<ConversationView> {
    return this.conversations.detail(await this.conversations.coachViewer(user.id), id);
  }

  @Post(':id/messages')
  @HttpCode(200)
  async post(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: conversationMessageSchema }) body: z.output<typeof conversationMessageSchema>): Promise<ConversationView> {
    return this.conversations.post(await this.conversations.coachViewer(user.id), actor(user, req), id, body.body);
  }

  @Post(':id/status')
  @HttpCode(200)
  async status(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: conversationStatusSchema }) body: z.output<typeof conversationStatusSchema>): Promise<ConversationView> {
    return this.conversations.setResolved(await this.conversations.coachViewer(user.id), actor(user, req), id, body.resolved);
  }
}
