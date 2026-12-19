import { Module } from '@nestjs/common';
import { MentorshipReportSource } from './report-source.js';
import { AccelerationModule } from '../acceleration/acceleration.module.js';
import { AccessModule } from '../access/access.module.js';
import { CalendarModule } from '../calendar/calendar.module.js';
import { CompaniesModule } from '../companies/companies.service.js';
import { IdentityModule } from '../identity/identity.module.js';
import { ProgramsModule } from '../programs/programs.module.js';
import { ConversationsService } from './conversations.service.js';
import { CoachConversationsController, CoachMentorshipController, CompanyCoachController, CompanyMentorshipController, MentorMentorshipController } from './mentorship.controller.js';
import { MentorshipService } from './mentorship.service.js';

/** Mentorship (6.4a, P-49): mentor profiles, requests, active mentorships, sessions (via the calendar) and session reports. */
@Module({
  imports: [AccessModule, ProgramsModule, IdentityModule, CompaniesModule, AccelerationModule, CalendarModule],
  controllers: [CompanyMentorshipController, MentorMentorshipController, CoachMentorshipController, CompanyCoachController, CoachConversationsController],
  providers: [MentorshipService, ConversationsService, MentorshipReportSource],
  exports: [MentorshipService, ConversationsService],
})
export class MentorshipModule {}
