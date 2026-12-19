import { Body, Controller, Get, Param, Put, Query, Req } from '@nestjs/common';
import { notificationHistoryQuerySchema, notificationSettingSchema, type NotificationHistoryView, type NotificationSettingsView } from '@radar/contracts';
import type { z } from 'zod';
import { clientIp, CurrentUser, type RadarRequest, type SessionUser } from '../../core/http.js';
import { RequireCapability } from '../access/capability.guard.js';
import { NotificationsAdminService } from './notifications-admin.service.js';

/** Admin › Support & communications › Notifications (Admin §9.2–9.3; 7.4b, P-70). */
@Controller('admin/notifications')
@RequireCapability('admin.support')
export class NotificationsAdminController {
  constructor(private readonly admin: NotificationsAdminService) {}

  @Get('settings')
  settings(@CurrentUser() user: SessionUser): Promise<NotificationSettingsView> {
    return this.admin.settings(user.id);
  }

  @Put('settings/:type')
  save(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('type') type: string, @Body({ schema: notificationSettingSchema }) body: z.output<typeof notificationSettingSchema>): Promise<NotificationSettingsView> {
    return this.admin.save({ id: user.id, ip: clientIp(req) }, type, body);
  }

  @Get('history')
  history(@Query({ schema: notificationHistoryQuerySchema }) q: z.output<typeof notificationHistoryQuerySchema>): Promise<NotificationHistoryView> {
    return this.admin.history(q);
  }
}
