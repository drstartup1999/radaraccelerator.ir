/**
 * Baseline records every environment needs, production included (8.1d): brand defaults and the
 * built-in admin permission profiles. Idempotent and never overwrites what admins changed later.
 */
import { DEFAULT_BRAND_TOKENS } from '@radar/contracts';
import type { createPrismaClient } from './index.js';

type Client = ReturnType<typeof createPrismaClient>;

export const BUILT_IN_PROFILES = [
  {
    key: 'full_admin',
    name: 'مدیر کامل',
    description: 'همه‌ی بخش‌های پنل ادمین، به‌جز پشتیبان‌گیری و بازیابی.',
    permissions: ['programs.manage', 'users.manage', 'users.permissions', 'companies.manage', 'content.manage', 'content.brand', 'finance.manage', 'finance.configure', 'finance.refund', 'finance.export', 'support.manage', 'reports.export', 'templates.manage', 'system.manage'],
  },
  { key: 'financial_admin', name: 'مدیر مالی', description: 'مالی و پرداخت‌ها و گزارش‌ها.', permissions: ['finance.manage', 'finance.configure', 'finance.refund', 'finance.export', 'reports.view'] },
  { key: 'support_agent', name: 'کارشناس پشتیبانی', description: 'پاسخ به تیکت‌های شرکت‌ها و مدیریت آن‌ها.', permissions: ['support.manage'] },
  { key: 'user_manager', name: 'مدیر کاربران', description: 'ساخت و ویرایش حساب کوچ، منتور، ارزیاب و شورا؛ بدون تغییر مجوز مدیران.', permissions: ['users.manage'] },
];

/** Returns the built-in profiles by key. */
export async function applyBaseline(prisma: Client): Promise<Map<string, { id: string }>> {
  await prisma.brandSetting.upsert({ where: { id: 'default' }, create: { id: 'default', tokens: DEFAULT_BRAND_TOKENS as object }, update: {} });
  // Seeded once: after that, admins edit them in the panel and this leaves them alone.
  const profiles = new Map<string, { id: string }>();
  for (const p of BUILT_IN_PROFILES) {
    profiles.set(p.key, await prisma.permissionProfile.upsert({ where: { key: p.key }, create: p, update: {} }));
  }
  return profiles;
}
