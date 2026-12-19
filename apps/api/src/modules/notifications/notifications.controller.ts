import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { notificationAudienceQuerySchema, notificationQuerySchema, type NotificationPage, type NotificationSummary } from '@radar/contracts';
import type { z } from 'zod';
import { CurrentUser, type SessionUser } from '../../core/http.js';
import { NotificationsService } from './notifications.service.js';

const pageQuery = notificationQuerySchema.extend(notificationAudienceQuerySchema.shape);

/** The signed-in person's own notifications (7.4a, P-69); every route reads or changes only their rows. */
@Controller('me/notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  page(@CurrentUser() user: SessionUser, @Query({ schema: pageQuery }) q: z.output<typeof pageQuery>): Promise<NotificationPage> {
    return this.notifications.page(user.id, q.audience, q);
  }

  @Get('summary')
  summary(@CurrentUser() user: SessionUser, @Query({ schema: notificationAudienceQuerySchema }) q: z.output<typeof notificationAudienceQuerySchema>): Promise<NotificationSummary> {
    return this.notifications.summary(user.id, q.audience);
  }

  @Post('read-all')
  @HttpCode(204)
  async readAll(@CurrentUser() user: SessionUser, @Query({ schema: notificationAudienceQuerySchema }) q: z.output<typeof notificationAudienceQuerySchema>): Promise<void> {
    await this.notifications.markAllRead(user.id, q.audience);
  }

  @Post(':id/read')
  @HttpCode(204)
  async read(@CurrentUser() user: SessionUser, @Param('id', new ParseUUIDPipe()) id: string): Promise<void> {
    await this.notifications.markRead(user.id, id);
  }
}
