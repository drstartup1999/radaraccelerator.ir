import { BadRequestException, Body, Controller, Get, Patch, Query } from '@nestjs/common';
import { updatePreferencesSchema, WORKSPACES, type Me, type Preferences, type WorkspaceKey, type WorkspaceNavigation } from '@radar/contracts';
import type { z } from 'zod';
import { CurrentUser, type SessionUser } from '../../core/http.js';
import { PrismaService } from '../../core/prisma.service.js';
import { AccessService } from './access.service.js';

@Controller('me')
export class MeController {
  constructor(
    private readonly access: AccessService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  me(@CurrentUser() user: SessionUser): Promise<Me> {
    return this.access.me(user.id);
  }

  @Get('navigation')
  navigation(@CurrentUser() user: SessionUser, @Query('workspace') workspace: string): Promise<WorkspaceNavigation> {
    if (!(WORKSPACES as readonly string[]).includes(workspace)) throw new BadRequestException('فضای کاری نامعتبر است.');
    return this.access.navigation(user.id, workspace as WorkspaceKey);
  }

  /** Personal appearance settings only; never touches brand tokens. */
  @Patch('preferences')
  async preferences(
    @CurrentUser() user: SessionUser,
    @Body({ schema: updatePreferencesSchema }) body: z.output<typeof updatePreferencesSchema>,
  ): Promise<Preferences> {
    const p = await this.prisma.client.userPreference.upsert({
      where: { userId: user.id },
      create: { userId: user.id, ...body },
      update: body,
    });
    return { theme: p.theme, density: p.density, fontSize: p.fontSize, sidebarCollapsed: p.sidebarCollapsed, calendar: p.calendar };
  }
}
