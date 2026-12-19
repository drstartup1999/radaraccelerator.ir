import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Req } from '@nestjs/common';
import { backupRunSchema, backupSettingsSchema, restoreSchema, type BackupCenterView, type RestoreRunView } from '@radar/contracts';
import type { z } from 'zod';
import { clientIp, CurrentUser, type RadarRequest, type SessionUser } from '../../core/http.js';
import { AccessService } from '../access/access.service.js';
import { RequireCapability } from '../access/capability.guard.js';
import { BackupService } from './backup.service.js';

const actor = (user: SessionUser, req: RadarRequest) => ({ id: user.id, ip: clientIp(req) });

/** Admin › Reports & system management › Backup and recovery (Admin §10.4, P-67): backup.manage only. */
@Controller('admin/backup')
@RequireCapability('admin.reports')
export class BackupController {
  constructor(
    private readonly service: BackupService,
    private readonly access: AccessService,
  ) {}

  @Get()
  async center(@CurrentUser() user: SessionUser): Promise<BackupCenterView> {
    await this.access.require(user.id, 'backup.manage');
    return this.service.center();
  }

  @Post('runs')
  @HttpCode(200)
  async run(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Body({ schema: backupRunSchema }) body: z.output<typeof backupRunSchema>): Promise<BackupCenterView> {
    await this.access.require(user.id, 'backup.manage');
    return this.service.manual(actor(user, req), body.note);
  }

  @Put('settings')
  async settings(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Body({ schema: backupSettingsSchema }) body: z.output<typeof backupSettingsSchema>): Promise<BackupCenterView> {
    await this.access.require(user.id, 'backup.manage');
    return this.service.saveSettings(actor(user, req), body);
  }

  @Post('runs/:id/restore')
  @HttpCode(200)
  async restore(@CurrentUser() user: SessionUser, @Req() req: RadarRequest, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: restoreSchema }) body: z.output<typeof restoreSchema>): Promise<RestoreRunView> {
    await this.access.require(user.id, 'backup.manage');
    return this.service.restore(actor(user, req), id, body.note);
  }
}
