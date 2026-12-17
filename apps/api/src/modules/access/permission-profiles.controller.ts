import { Body, ConflictException, Controller, Get, NotFoundException, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { expandPermissions, permissionProfileSchema, type PermissionProfileView } from '@radar/contracts';
import { z } from 'zod';
import { CurrentUser, type SessionUser } from '../../core/http.js';
import { PrismaService } from '../../core/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { AccessService } from './access.service.js';
import { RequireCapability } from './capability.guard.js';

const updateSchema = permissionProfileSchema.extend({
  /** updatedAt the editor loaded; a newer save in between is refused instead of overwritten. */
  expectedUpdatedAt: z.iso.datetime(),
});

/**
 * Permission profiles (Admin spec §5.3): named, combinable sets of admin permissions.
 * Anyone with users.view sees them; creating and editing needs users.permissions.
 * Profiles are never deleted here: history in the audit log refers to them.
 */
@Controller('admin/permission-profiles')
@RequireCapability('admin.users')
export class PermissionProfilesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
  ) {}

  private view(p: { id: string; key: string | null; name: string; description: string | null; permissions: string[]; updatedAt: Date; _count: { grants: number } }): PermissionProfileView {
    return {
      id: p.id,
      key: p.key,
      name: p.name,
      description: p.description,
      permissions: expandPermissions(p.permissions),
      system: p.key !== null,
      holders: p._count.grants,
      updatedAt: p.updatedAt.toISOString(),
    };
  }

  @Get()
  async list(): Promise<PermissionProfileView[]> {
    const rows = await this.prisma.client.permissionProfile.findMany({ include: { _count: { select: { grants: true } } }, orderBy: [{ createdAt: 'asc' }] });
    return rows.map((r) => this.view(r));
  }

  @Get(':id')
  async get(@Param('id', ParseUUIDPipe) id: string): Promise<PermissionProfileView> {
    const row = await this.prisma.client.permissionProfile.findUnique({ where: { id }, include: { _count: { select: { grants: true } } } });
    if (!row) throw new NotFoundException('این پروفایل وجود ندارد.');
    return this.view(row);
  }

  @Post()
  async create(@CurrentUser() user: SessionUser, @Body({ schema: permissionProfileSchema }) body: z.output<typeof permissionProfileSchema>): Promise<PermissionProfileView> {
    await this.access.require(user.id, 'users.permissions');
    await this.uniqueName(body.name);
    const row = await this.prisma.client.permissionProfile.create({
      data: { name: body.name, description: body.description, permissions: expandPermissions(body.permissions) },
      include: { _count: { select: { grants: true } } },
    });
    await this.audit.record({ actorId: user.id, action: 'permission_profile.created', entityType: 'permission_profile', entityId: row.id, data: { name: row.name, permissions: row.permissions } });
    return this.view(row);
  }

  @Put(':id')
  async update(
    @CurrentUser() user: SessionUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: updateSchema }) body: z.output<typeof updateSchema>,
  ): Promise<PermissionProfileView> {
    await this.access.require(user.id, 'users.permissions');
    const before = await this.prisma.client.permissionProfile.findUnique({ where: { id } });
    if (!before) throw new NotFoundException('این پروفایل وجود ندارد.');
    if (before.updatedAt.toISOString() !== body.expectedUpdatedAt) {
      throw new ConflictException('این پروفایل در این فاصله ویرایش شده است. صفحه را تازه کنید و دوباره تغییر دهید.');
    }
    await this.uniqueName(body.name, id);
    const permissions = expandPermissions(body.permissions);
    const row = await this.prisma.client.permissionProfile.update({
      where: { id },
      data: { name: body.name, description: body.description, permissions },
      include: { _count: { select: { grants: true } } },
    });
    await this.audit.record({
      actorId: user.id,
      action: 'permission_profile.updated',
      entityType: 'permission_profile',
      entityId: id,
      data: { before: { name: before.name, description: before.description, permissions: before.permissions }, after: { name: row.name, description: row.description, permissions } },
    });
    return this.view(row);
  }

  private async uniqueName(name: string, exceptId?: string) {
    const clash = await this.prisma.client.permissionProfile.findFirst({ where: { name: { equals: name, mode: 'insensitive' }, ...(exceptId ? { id: { not: exceptId } } : {}) } });
    if (clash) throw new ConflictException({ statusCode: 409, message: 'پروفایلی با این نام وجود دارد.', fields: { name: 'پروفایلی با این نام وجود دارد.' } });
  }
}
