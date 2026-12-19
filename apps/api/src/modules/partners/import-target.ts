import { Injectable, type OnModuleInit } from '@nestjs/common';
import { partnerSchema, splitList } from '@radar/contracts';
import { PrismaService } from '../../core/prisma.service.js';
import { ImportTargetRegistry, type ImportCheck } from '../reporting/import-targets.js';
import { PartnersService } from './partners.service.js';

const fold = (s: string) => s.replace(/[ي]/g, 'ی').replace(/[ك]/g, 'ک').replace(/\u200c/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();

/**
 * Import target «شرکای خدماتی» (P-64): partners arrive as drafts for every program, so nothing reaches companies
 * before an admin reviews and publishes each one (P-50). Categories are matched by name.
 */
@Injectable()
export class PartnersImportTarget implements OnModuleInit {
  constructor(
    private readonly registry: ImportTargetRegistry,
    private readonly prisma: PrismaService,
    private readonly partners: PartnersService,
  ) {}

  private async categories() {
    const rows = await this.prisma.client.partnerCategory.findMany({ where: { archived: false }, select: { id: true, name: true } });
    return new Map(rows.map((c) => [fold(c.name), c.id]));
  }

  /** Category names may contain a Persian comma themselves («لجستیک، حمل‌ونقل و …»): join pieces that form one. */
  private categoryNames(cell: string, cats: Map<string, string>): string[] {
    const parts = splitList(cell);
    const out: string[] = [];
    for (let i = 0; i < parts.length; ) {
      let j = parts.length;
      while (j > i + 1 && !cats.has(fold(parts.slice(i, j).join('، ')))) j--;
      out.push(parts.slice(i, j).join('، '));
      i = j;
    }
    return out;
  }

  private parse(row: Record<string, string>, cats: Map<string, string>) {
    const names = this.categoryNames(row.categories ?? '', cats);
    const unknown = names.filter((n) => !cats.has(fold(n)));
    const parsed = partnerSchema.safeParse({
      name: row.name ?? '',
      summary: row.summary ?? '',
      categoryIds: names.map((n) => cats.get(fold(n))).filter((x): x is string => !!x),
      services: row.services ?? '',
      countries: splitList(row.countries ?? ''),
      contactPerson: row.contactPerson ?? '',
      phone: row.phone ?? '',
      email: row.email ?? '',
      website: row.website ?? '',
      channels: row.channels ?? '',
      benefits: row.benefits ?? '',
      programIds: [],
      status: 'draft',
    });
    return { parsed, unknown };
  }

  onModuleInit() {
    this.registry.register({
      key: 'partners',
      label: 'شرکای خدماتی',
      description: 'افزودن گروهی شرکا به فهرست شرکا. همه به‌صورت پیش‌نویس وارد می‌شوند و تا انتشار، شرکت‌ها آن‌ها را نمی‌بینند.',
      permission: 'companies.manage',
      fields: [
        { key: 'name', label: 'نام سازمان', required: true, hint: '۲ تا ۱۶۰ نویسه.', aliases: ['نام', 'name', 'سازمان', 'شرکت'], example: 'نمونه: شرکت حمل‌ونقل الف' },
        { key: 'summary', label: 'معرفی کوتاه', required: true, hint: '۱۰ تا ۳۰۰ نویسه.', aliases: ['معرفی', 'summary', 'خلاصه'], example: 'حمل دریایی و زمینی به کشورهای همسایه' },
        { key: 'categories', label: 'دسته‌ها', required: true, hint: 'نام دسته‌های فهرست شرکا، با ویرگول.', aliases: ['دسته', 'category', 'categories', 'دسته خدمت'], example: 'لجستیک، حمل‌ونقل و فورواردری' },
        { key: 'services', label: 'شرح خدمات', required: true, hint: 'دست‌کم ۱۰ نویسه.', aliases: ['خدمات', 'services'], example: 'فورواردری، ترخیص، بیمه‌ی بار' },
        { key: 'countries', label: 'کشورها', required: false, hint: 'با ویرگول.', aliases: ['کشور', 'countries', 'منطقه'], example: 'عراق، امارات' },
        { key: 'contactPerson', label: 'رابط', required: false, hint: '', aliases: ['contact', 'نام رابط'], example: '' },
        { key: 'phone', label: 'تلفن', required: false, hint: '', aliases: ['phone', 'شماره تماس', 'تلفن تماس'], example: '' },
        { key: 'email', label: 'ایمیل', required: false, hint: '', aliases: ['email'], example: '' },
        { key: 'website', label: 'وب‌سایت', required: false, hint: 'با https://', aliases: ['website', 'سایت', 'وبسایت'], example: '' },
        { key: 'channels', label: 'راه‌های ارتباطی دیگر', required: false, hint: '', aliases: ['channels'], example: '' },
        { key: 'benefits', label: 'شرایط ویژه', required: false, hint: '', aliases: ['benefits', 'شرایط ویژه برای شرکت‌های رادار'], example: '' },
      ],
      check: async (rows): Promise<ImportCheck[]> => {
        const cats = await this.categories();
        const existing = new Set((await this.prisma.client.partner.findMany({ select: { name: true } })).map((p) => fold(p.name)));
        const seen = new Map<string, number>();
        return rows.map((row, i): ImportCheck => {
          const { parsed, unknown } = this.parse(row, cats);
          const label = row.name || '—';
          const messages = [...new Set(parsed.success ? [] : parsed.error.issues.map((x) => x.message))];
          if (unknown.length) messages.push(`دسته‌ی ناشناخته: ${unknown.join('، ')}. اول آن را در فهرست شرکا بسازید.`);
          if (messages.length || !parsed.success) return { status: 'error', label, messages };
          const key = fold(parsed.data.name);
          if (existing.has(key)) return { status: 'duplicate', label, messages: ['شریکی با همین نام در فهرست هست.'] };
          const first = seen.get(key);
          if (first !== undefined) return { status: 'duplicate', label, messages: [`همین نام در ردیف ${first.toLocaleString('fa-IR')} فایل هم آمده است.`] };
          seen.set(key, i + 2);
          const warn = !parsed.data.phone && !parsed.data.email && !parsed.data.website ? ['هیچ راه تماسی ندارد؛ پیش از انتشار کامل کنید.'] : [];
          return { status: warn.length ? 'warning' : 'ok', label, messages: warn };
        });
      },
      create: async (actor, row) => {
        const { parsed } = this.parse(row, await this.categories());
        if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? 'نامعتبر');
        await this.partners.create(actor, parsed.data);
      },
    });
  }
}
