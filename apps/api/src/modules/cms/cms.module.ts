import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, Module, NotFoundException, Param, Put, Query } from '@nestjs/common';
import { ARTICLE_TYPES, RESOURCE_KINDS, type ArticleDetail, type ArticlePage, type ArticleType, type FaqItem, type HomePayload, type PublicResource, type ResourceKind } from '@radar/contracts';
import { z } from 'zod';
import { CurrentUser, Public, type SessionUser } from '../../core/http.js';
import { AccessModule } from '../access/access.module.js';
import { AccessService } from '../access/access.service.js';
import { RequireCapability } from '../access/capability.guard.js';
import { BLOCK_KEYS, CmsService, type BlockKey } from './cms.service.js';

const saveSchema = z.object({ content: z.unknown(), expectedVersion: z.number().int().min(0) });
const blockKey = (key: string): BlockKey => {
  if (!(BLOCK_KEYS as string[]).includes(key)) throw new NotFoundException('این بخش محتوا وجود ندارد.');
  return key as BlockKey;
};

@Controller('content')
export class ContentController {
  constructor(
    private readonly cms: CmsService,
    private readonly access: AccessService,
  ) {}

  /** Public: the home page reads this on every request (block + FAQ shown on home). */
  @Public()
  @Get('home')
  home(): Promise<HomePayload> {
    return this.cms.home();
  }

  /** Public: about, services, contact, site (footer). */
  @Public()
  @Get(':key')
  block(@Param('key') key: string) {
    return this.cms.block(blockKey(key));
  }

  /** Admin › Website & Content. The editing UI arrives in checkpoint 3.5; the API and versioning exist now. */
  @RequireCapability('admin.content')
  @Put(':key')
  async save(@CurrentUser() user: SessionUser, @Param('key') key: string, @Body({ schema: saveSchema }) body: z.output<typeof saveSchema>) {
    const k = blockKey(key);
    if (!(await this.access.can(user.id, 'content.manage'))) throw new ForbiddenException('اجازه‌ی ویرایش محتوای سایت را ندارید.');
    let res: Awaited<ReturnType<CmsService['saveBlock']>>;
    try {
      res = await this.cms.saveBlock(k, body.content, body.expectedVersion, user.id);
    } catch (e) {
      if (e instanceof z.ZodError) throw new BadRequestException({ message: 'محتوا معتبر نیست.', issues: e.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) });
      throw e;
    }
    if ('conflict' in res) throw new ConflictException(`این محتوا در این فاصله ویرایش شده است (نسخه‌ی ${res.conflict}). صفحه را دوباره باز کنید.`);
    return res;
  }
}

@Controller()
export class PublicCmsController {
  constructor(private readonly cms: CmsService) {}

  @Public()
  @Get('faq')
  faq(): Promise<FaqItem[]> {
    return this.cms.faq();
  }

  /** `?type=news|blog&page=1` */
  @Public()
  @Get('articles')
  articles(@Query('type') type?: string, @Query('page') page?: string): Promise<ArticlePage> {
    const t = (ARTICLE_TYPES as readonly string[]).includes(type ?? '') ? (type as ArticleType) : null;
    const p = Math.min(Math.max(Number.parseInt(page ?? '1', 10) || 1, 1), 1000);
    return this.cms.articles(t, p);
  }

  @Public()
  @Get('articles/:slug')
  async article(@Param('slug') slug: string): Promise<ArticleDetail> {
    const a = await this.cms.article(slug);
    if (!a) throw new NotFoundException('این مطلب پیدا نشد.');
    return a;
  }

  /** `?kind=guide|article|video|file|link` */
  @Public()
  @Get('resources')
  resources(@Query('kind') kind?: string): Promise<PublicResource[]> {
    return this.cms.resources((RESOURCE_KINDS as readonly string[]).includes(kind ?? '') ? (kind as ResourceKind) : null);
  }
}

@Module({ imports: [AccessModule], controllers: [ContentController, PublicCmsController], providers: [CmsService], exports: [CmsService] })
export class CmsModule {}
