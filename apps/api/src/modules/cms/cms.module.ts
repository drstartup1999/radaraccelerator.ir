import { Body, ConflictException, Controller, ForbiddenException, Get, Module, Put } from '@nestjs/common';
import { homeContentSchema, type HomePayload } from '@radar/contracts';
import { z } from 'zod';
import { CurrentUser, Public, type SessionUser } from '../../core/http.js';
import { AccessModule } from '../access/access.module.js';
import { AccessService } from '../access/access.service.js';
import { RequireCapability } from '../access/capability.guard.js';
import { CmsService } from './cms.service.js';

const saveHomeSchema = z.object({ content: homeContentSchema, expectedVersion: z.number().int().min(0) });

@Controller('content')
export class CmsController {
  constructor(
    private readonly cms: CmsService,
    private readonly access: AccessService,
  ) {}

  /** Public: the home page reads this on every request. */
  @Public()
  @Get('home')
  home(): Promise<HomePayload> {
    return this.cms.home();
  }

  /** Admin › Website & Content. Editing UI arrives in checkpoint 3.5; the API and versioning exist now. */
  @RequireCapability('admin.content')
  @Put('home')
  async saveHome(@CurrentUser() user: SessionUser, @Body({ schema: saveHomeSchema }) body: z.output<typeof saveHomeSchema>) {
    if (!(await this.access.can(user.id, 'content.manage'))) throw new ForbiddenException('اجازه‌ی ویرایش محتوای سایت را ندارید.');
    const res = await this.cms.saveHome(body.content, body.expectedVersion, user.id);
    if ('conflict' in res) throw new ConflictException(`این محتوا در این فاصله ویرایش شده است (نسخه‌ی ${res.conflict}). صفحه را دوباره باز کنید.`);
    return res;
  }
}

@Module({ imports: [AccessModule], controllers: [CmsController], providers: [CmsService], exports: [CmsService] })
export class CmsModule {}
