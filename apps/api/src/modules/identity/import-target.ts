import { Injectable, type OnModuleInit } from '@nestjs/common';
import { createUserSchema, ROLE_LABELS, splitList, type AssignableRole } from '@radar/contracts';
import { PrismaService } from '../../core/prisma.service.js';
import { ImportTargetRegistry, type ImportCheck } from '../reporting/import-targets.js';
import { UsersAdminService } from './users-admin.service.js';

/** Roles an import may give: staff of programs only. Admin roles stay a one-by-one decision (users.permissions). */
const IMPORT_ROLES = ['coach', 'mentor', 'evaluator', 'council'] as const satisfies readonly AssignableRole[];

function roleOf(v: string): AssignableRole | null {
  const x = v.trim().toLowerCase();
  for (const r of IMPORT_ROLES) if (x === r || x === ROLE_LABELS[r].toLowerCase()) return r;
  if (x === 'ارزیاب') return 'evaluator';
  if (x === 'شورا' || x === 'عضو شورا' || x === 'شورای راهبردی') return 'council';
  return null;
}

/** Import target «کاربران (کوچ، منتور، ارزیاب، شورا)» (P-64); each row is created as in Users › New user. */
@Injectable()
export class UsersImportTarget implements OnModuleInit {
  constructor(
    private readonly registry: ImportTargetRegistry,
    private readonly prisma: PrismaService,
    private readonly users: UsersAdminService,
  ) {}

  private parse(row: Record<string, string>) {
    const unknown: string[] = [];
    const roles = splitList(row.roles ?? '').map((r) => roleOf(r) ?? (unknown.push(r), null)).filter((r): r is AssignableRole => !!r);
    const parsed = createUserSchema.safeParse({ fullName: row.fullName ?? '', mobile: row.mobile ?? '', email: row.email ?? '', roles: [...new Set(roles)] });
    return { parsed, unknown };
  }

  onModuleInit() {
    this.registry.register({
      key: 'users',
      label: 'کاربران کارشناس',
      description: 'ساخت گروهی حساب کوچ، منتور، ارزیاب و عضو شورا. نقش‌های مدیر از این راه داده نمی‌شوند.',
      permission: 'users.manage',
      fields: [
        { key: 'fullName', label: 'نام و نام خانوادگی', required: true, hint: '۳ تا ۸۰ نویسه.', aliases: ['نام', 'name', 'full name', 'fullname', 'نام کامل'], example: 'مریم احمدی' },
        { key: 'mobile', label: 'موبایل', required: true, hint: 'مثل ۰۹۱۲۳۴۵۶۷۸۹؛ ورود با همین شماره است.', aliases: ['شماره موبایل', 'تلفن همراه', 'همراه', 'mobile', 'phone'], example: '09120000000' },
        { key: 'email', label: 'ایمیل', required: false, hint: 'اختیاری.', aliases: ['email', 'e-mail', 'پست الکترونیک'], example: 'maryam@example.com' },
        { key: 'roles', label: 'نقش‌ها', required: true, hint: 'کوچ، منتور، ارزیاب یا عضو شورا؛ چند نقش را با ویرگول جدا کنید.', aliases: ['نقش', 'role', 'roles'], example: 'کوچ، منتور' },
      ],
      check: async (rows): Promise<ImportCheck[]> => {
        const parsed = rows.map((r) => this.parse(r));
        const mobiles = parsed.map((p) => (p.parsed.success ? p.parsed.data.mobile : null)).filter((m): m is string => !!m);
        const existing = new Set((await this.prisma.client.user.findMany({ where: { mobile: { in: mobiles } }, select: { mobile: true } })).map((u) => u.mobile));
        const seen = new Map<string, number>();
        return parsed.map(({ parsed: p, unknown }, i): ImportCheck => {
          const label = rows[i]!.fullName || rows[i]!.mobile || '—';
          const messages = [...new Set(p.success ? [] : p.error.issues.map((x) => x.message))];
          if (unknown.length) messages.push(`نقش ناشناخته: ${unknown.join('، ')}. فقط کوچ، منتور، ارزیاب و عضو شورا.`);
          if (messages.length || !p.success) return { status: 'error', label, messages };
          if (existing.has(p.data.mobile)) return { status: 'duplicate', label, messages: ['کاربری با این موبایل از قبل هست؛ نقش‌هایش را از صفحه‌ی همان کاربر تغییر دهید.'] };
          const first = seen.get(p.data.mobile);
          if (first !== undefined) return { status: 'duplicate', label, messages: [`همین موبایل در ردیف ${first.toLocaleString('fa-IR')} فایل هم آمده است.`] };
          seen.set(p.data.mobile, i + 2);
          return { status: p.data.email ? 'ok' : 'warning', label, messages: p.data.email ? [] : ['بدون ایمیل؛ ورود فقط با موبایل است.'] };
        });
      },
      create: async (actor, row) => {
        const { parsed } = this.parse(row);
        if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? 'نامعتبر');
        await this.users.create(actor, parsed.data);
      },
    });
  }
}
