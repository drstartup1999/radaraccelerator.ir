/**
 * Development / staging seed. Every record here is a clearly marked TEST record, never real content.
 * Idempotent: safe to run repeatedly.
 */
import path from 'node:path';
import { config } from 'dotenv';
import type { BrandTokens } from '@radar/contracts';
import { createPrismaClient, type LifecycleLevel, type LifecycleSubStatus, type Role } from './index.js';

config({ path: path.resolve(import.meta.dirname, '../../../.env') });

const prisma = createPrismaClient();

export const DEFAULT_BRAND: BrandTokens = {
  primary: '#35BDD1',
  primaryText: '#000000',
  link: '#0E7C8C',
  accent: '#FFA62F',
  accentText: '#000000',
  ink: '#000000',
  background: '#FAF9F6',
  fontFamily: 'Vazirmatn',
  logo: { horizontal: null, vertical: null, logotype: null, symbol: null },
  name: 'رادار',
  tagline: 'شتابدهنده آنلاین اتاق بازرگانی اصفهان',
};

const PROGRAM_ID = '00000000-0000-4000-8000-000000000001';
/** A second test program with an open application window, so the public site shows a live call. */
const UPCOMING_PROGRAM_ID = '00000000-0000-4000-8000-000000000002';
/** A finished test program, so the public programs page shows its "completed" section. */
const COMPLETED_PROGRAM_ID = '00000000-0000-4000-8000-000000000003';
/** A draft in the program builder, so the admin list shows every state. Never public. */
const DRAFT_PROGRAM_ID = '00000000-0000-4000-8000-000000000004';
const DAY = 24 * 60 * 60 * 1000;

/** Placeholder public content for test programs; real text is entered by Admin in the program builder. */
const testPublic = (slug: string) => ({
  slug,
  summary: '[جای‌گذار] خلاصه‌ی یک‌خطی برنامه که مدیر در تنظیمات برنامه وارد می‌کند.',
  publicInfo: {
    description:
      '[جای‌گذار] معرفی برنامه از تنظیمات برنامه خوانده می‌شود: هدف، مخاطب و آن‌چه شرکت‌ها در پایان به دست می‌آورند.\n\n[جای‌گذار] پاراگراف دوم معرفی.',
    eligibility: ['[جای‌گذار] شرط اول از تنظیمات برنامه', '[جای‌گذار] شرط دوم از تنظیمات برنامه', '[جای‌گذار] شرط سوم از تنظیمات برنامه'],
  },
});

/** Placeholder FAQ for test/staging only. Real questions come from hamed (inputs-needed.md). */
const SEED_FAQ = [
  { id: '00000000-0000-4000-8100-000000000001', question: '[جای‌گذار] چه شرکت‌هایی می‌توانند در رادار ثبت‌نام کنند؟', answer: '[جای‌گذار] پاسخ این پرسش را مدیر سایت از بخش «محتوای سایت» وارد می‌کند.' },
  { id: '00000000-0000-4000-8100-000000000002', question: '[جای‌گذار] شرکت در دوره‌ها هزینه دارد؟', answer: '[جای‌گذار] پاسخ این پرسش را مدیر سایت از بخش «محتوای سایت» وارد می‌کند.' },
  { id: '00000000-0000-4000-8100-000000000003', question: '[جای‌گذار] مراحل پذیرش چقدر طول می‌کشد؟', answer: '[جای‌گذار] پاسخ این پرسش را مدیر سایت از بخش «محتوای سایت» وارد می‌کند.' },
  { id: '00000000-0000-4000-8100-000000000004', question: '[جای‌گذار] اگر پذیرفته نشویم، می‌توانیم دوباره درخواست بدهیم؟', answer: '[جای‌گذار] پاسخ این پرسش را مدیر سایت از بخش «محتوای سایت» وارد می‌کند.' },
  { id: '00000000-0000-4000-8100-000000000005', question: '[جای‌گذار] حساب کاربری را چطور بسازیم؟', answer: '[جای‌گذار] پاسخ این پرسش را مدیر سایت از بخش «محتوای سایت» وارد می‌کند.' },
  { id: '00000000-0000-4000-8100-000000000006', question: '[جای‌گذار] اگر کد پیامکی نرسید چه کنیم؟', answer: '[جای‌گذار] پاسخ این پرسش را مدیر سایت از بخش «محتوای سایت» وارد می‌کند.' },
].map((f, i) => ({ ...f, category: i < 4 ? '[جای‌گذار] برنامه‌ها و پذیرش' : '[جای‌گذار] حساب کاربری' }));

/** Placeholder News & Blog posts for test/staging only. */
const SEED_ARTICLES = [
  { slug: 'test-news-1', type: 'news' as const, title: '[آزمایشی] عنوان خبر نمونه‌ی اول', excerpt: '[جای‌گذار] خلاصه‌ی خبر که مدیر سایت وارد می‌کند و در فهرست اخبار نمایش داده می‌شود.' },
  { slug: 'test-blog-1', type: 'blog' as const, title: '[آزمایشی] عنوان یادداشت بلاگ نمونه', excerpt: '[جای‌گذار] خلاصه‌ی یادداشت که مدیر سایت وارد می‌کند و در فهرست بلاگ نمایش داده می‌شود.' },
  { slug: 'test-news-2', type: 'news' as const, title: '[آزمایشی] عنوان خبر نمونه‌ی دوم', excerpt: '[جای‌گذار] خلاصه‌ی خبر که مدیر سایت وارد می‌کند.' },
  { slug: 'test-blog-2', type: 'blog' as const, title: '[آزمایشی] عنوان یادداشت دوم بلاگ', excerpt: '[جای‌گذار] خلاصه‌ی یادداشت که مدیر سایت وارد می‌کند.' },
];
const SEED_ARTICLE_BODY = [
  '[جای‌گذار] پاراگراف اول متن. متن کامل هر خبر یا یادداشت را مدیر سایت از بخش «محتوای سایت» وارد می‌کند.',
  '## [جای‌گذار] یک میان‌تیتر',
  '[جای‌گذار] پاراگراف دوم متن، برای دیدن فاصله‌ها و خوانایی در صفحه.',
  '- [جای‌گذار] مورد اول فهرست\n- [جای‌گذار] مورد دوم فهرست\n- [جای‌گذار] مورد سوم فهرست',
  '[جای‌گذار] پاراگراف پایانی متن.',
].join('\n\n');

/** Placeholder public resources for test/staging only; links point inside the site. */
const SEED_RESOURCES = [
  { id: '00000000-0000-4000-8200-000000000001', kind: 'guide' as const, title: '[آزمایشی] راهنمای نمونه', summary: '[جای‌گذار] توضیح کوتاه این منبع از بخش محتوا.', href: '/programs' },
  { id: '00000000-0000-4000-8200-000000000002', kind: 'article' as const, title: '[آزمایشی] مقاله‌ی آموزشی نمونه', summary: '[جای‌گذار] توضیح کوتاه این منبع از بخش محتوا.', href: '/news/test-blog-1' },
  { id: '00000000-0000-4000-8200-000000000003', kind: 'video' as const, title: '[آزمایشی] ویدیوی آموزشی نمونه', summary: '[جای‌گذار] توضیح کوتاه این منبع از بخش محتوا.', href: '/resources' },
  { id: '00000000-0000-4000-8200-000000000004', kind: 'link' as const, title: '[آزمایشی] پیوند مفید نمونه', summary: '[جای‌گذار] توضیح کوتاه این منبع از بخش محتوا.', href: '/faq' },
];

interface SeedUser {
  mobile: string;
  fullName: string;
  roles: Role[];
  staff?: ('coach' | 'mentor' | 'evaluator' | 'council' | 'admin')[];
  profiles?: string[];
  company?: { name: string; level: LifecycleLevel; subStatus: LifecycleSubStatus };
}

const BUILT_IN_PROFILES = [
  {
    key: 'full_admin',
    name: 'مدیر کامل',
    description: 'همه‌ی بخش‌های پنل ادمین، به‌جز پشتیبان‌گیری و بازیابی.',
    permissions: ['programs.manage', 'users.manage', 'users.permissions', 'companies.manage', 'content.manage', 'finance.manage', 'support.manage', 'reports.export', 'templates.manage', 'system.manage'],
  },
  { key: 'financial_admin', name: 'مدیر مالی', description: 'مالی و پرداخت‌ها و گزارش‌ها.', permissions: ['finance.manage', 'reports.view'] },
  { key: 'user_manager', name: 'مدیر کاربران', description: 'ساخت و ویرایش حساب کوچ، منتور، ارزیاب و شورا؛ بدون تغییر مجوز مدیران.', permissions: ['users.manage'] },
];

export const SEED_USERS: SeedUser[] = [
  { mobile: '09000000001', fullName: 'کاربر آزمایشی شرکت سطح ۱', roles: ['company_member'], company: { name: 'شرکت آزمایشی الف (ثبت‌نام‌شده)', level: 'registered', subStatus: 'active' } },
  { mobile: '09000000002', fullName: 'کاربر آزمایشی شرکت سطح ۲', roles: ['company_member'], company: { name: 'شرکت آزمایشی ب (متقاضی)', level: 'applicant', subStatus: 'active' } },
  { mobile: '09000000003', fullName: 'کاربر آزمایشی شرکت سطح ۳', roles: ['company_member'], company: { name: 'شرکت آزمایشی ج (پذیرفته‌شده)', level: 'accepted', subStatus: 'active' } },
  { mobile: '09000000004', fullName: 'کاربر آزمایشی شرکت فارغ‌التحصیل', roles: ['company_member'], company: { name: 'شرکت آزمایشی د (فارغ‌التحصیل)', level: 'accepted', subStatus: 'graduated' } },
  { mobile: '09000000011', fullName: 'کوچ آزمایشی', roles: ['coach'], staff: ['coach'] },
  { mobile: '09000000012', fullName: 'منتور آزمایشی', roles: ['mentor'], staff: ['mentor'] },
  { mobile: '09000000013', fullName: 'ارزیاب آزمایشی', roles: ['evaluator'], staff: ['evaluator'] },
  { mobile: '09000000014', fullName: 'عضو آزمایشی شورای راهبردی', roles: ['council'], staff: ['council'] },
  { mobile: '09000000021', fullName: 'مدیر ارشد آزمایشی', roles: ['super_admin'], staff: ['admin'] },
  { mobile: '09000000022', fullName: 'مدیر مالی آزمایشی', roles: ['admin'], profiles: ['financial_admin'] },
  { mobile: '09000000023', fullName: 'مدیر کاربران آزمایشی', roles: ['admin'], profiles: ['user_manager'] },
  { mobile: '09000000031', fullName: 'کوچ و منتور آزمایشی', roles: ['coach', 'mentor'], staff: ['coach', 'mentor'] },
];

async function main() {
  await prisma.brandSetting.upsert({
    where: { id: 'default' },
    create: { id: 'default', tokens: DEFAULT_BRAND as object },
    update: {},
  });

  // Built-in profiles. Seeded once: after that, admins edit them in the panel and the seed leaves them alone.
  const profiles = new Map<string, { id: string }>();
  for (const p of BUILT_IN_PROFILES) {
    profiles.set(p.key, await prisma.permissionProfile.upsert({ where: { key: p.key }, create: p, update: {} }));
  }

  await prisma.program.upsert({
    where: { id: PROGRAM_ID },
    create: { id: PROGRAM_ID, title: '[آزمایشی] برنامه‌ی شتاب‌دهی نمونه', status: 'ongoing', ...testPublic('sample-acceleration') },
    update: testPublic('sample-acceleration'),
  });

  const now = Date.now();
  const callWindow = { applyFrom: new Date(now - 3 * DAY), applyUntil: new Date(now + 30 * DAY), startsOn: new Date(now + 45 * DAY) };
  await prisma.program.upsert({
    where: { id: UPCOMING_PROGRAM_ID },
    create: { id: UPCOMING_PROGRAM_ID, title: '[آزمایشی] دوره‌ی بعدی شتاب‌دهی صادرات', status: 'upcoming', capacity: 30, ...callWindow, ...testPublic('next-export-acceleration') },
    // Dates move with each seed run so the test call for applications stays open.
    update: { ...callWindow, ...testPublic('next-export-acceleration') },
  });
  await prisma.program.upsert({
    where: { id: COMPLETED_PROGRAM_ID },
    create: { id: COMPLETED_PROGRAM_ID, title: '[آزمایشی] دوره‌ی برگزارشده', status: 'completed', startsOn: new Date('2026-03-21'), endsOn: new Date('2026-09-22'), capacity: 20, ...testPublic('past-cohort') },
    update: testPublic('past-cohort'),
  });
  await prisma.program.upsert({
    where: { id: DRAFT_PROGRAM_ID },
    create: { id: DRAFT_PROGRAM_ID, title: '[آزمایشی] پیش‌نویس برنامه‌ی تازه', summary: '[جای‌گذار] برنامه‌ای که هنوز در حال ساخت است.', status: 'draft' },
    update: {},
  });

  for (const [i, f] of SEED_FAQ.entries()) {
    await prisma.faqItem.upsert({
      where: { id: f.id },
      create: { ...f, sortOrder: i, published: true, showOnHome: i < 4 },
      update: { category: f.category },
    });
  }

  for (const [i, a] of SEED_ARTICLES.entries()) {
    const publishedAt = new Date(now - (i + 1) * 6 * DAY);
    await prisma.article.upsert({
      where: { slug: a.slug },
      create: { ...a, body: SEED_ARTICLE_BODY, status: 'published', publishedAt },
      update: {},
    });
  }
  // A draft that must never appear on the public site.
  await prisma.article.upsert({
    where: { slug: 'test-draft' },
    create: { slug: 'test-draft', type: 'news', title: '[آزمایشی] پیش‌نویس منتشرنشده', excerpt: 'نباید دیده شود.', body: 'نباید دیده شود.', status: 'draft' },
    update: {},
  });

  for (const [i, r] of SEED_RESOURCES.entries()) {
    await prisma.publicResource.upsert({
      where: { id: r.id },
      create: { ...r, sortOrder: i, status: 'published', publishedAt: new Date(now - i * DAY) },
      update: {},
    });
  }

  for (const u of SEED_USERS) {
    const user = await prisma.user.upsert({
      where: { mobile: u.mobile },
      create: { mobile: u.mobile, fullName: u.fullName, preference: { create: {} } },
      update: { fullName: u.fullName },
    });
    for (const role of u.roles) {
      const exists = await prisma.roleAssignment.findFirst({ where: { userId: user.id, role, scopeType: 'platform', scopeId: null } });
      if (!exists) await prisma.roleAssignment.create({ data: { userId: user.id, role } });
    }
    for (const staffRole of u.staff ?? []) {
      await prisma.programStaff.upsert({
        where: { programId_userId_staffRole: { programId: PROGRAM_ID, userId: user.id, staffRole } },
        create: { programId: PROGRAM_ID, userId: user.id, staffRole },
        update: {},
      });
    }
    if (u.roles.includes('super_admin')) {
      for (const programId of [UPCOMING_PROGRAM_ID, COMPLETED_PROGRAM_ID, DRAFT_PROGRAM_ID]) {
        await prisma.programStaff.upsert({
          where: { programId_userId_staffRole: { programId, userId: user.id, staffRole: 'admin' } },
          create: { programId, userId: user.id, staffRole: 'admin' },
          update: {},
        });
      }
    }
    for (const key of u.profiles ?? []) {
      const profile = profiles.get(key);
      if (!profile) continue;
      await prisma.adminPermissionGrant.upsert({
        where: { userId_profileId: { userId: user.id, profileId: profile.id } },
        create: { userId: user.id, profileId: profile.id },
        update: {},
      });
    }
    if (u.company) {
      const member = await prisma.companyMember.findFirst({ where: { userId: user.id }, include: { company: true } });
      const company = member?.company ?? (await prisma.company.create({ data: { name: u.company.name } }));
      if (!member) await prisma.companyMember.create({ data: { companyId: company.id, userId: user.id, memberRole: 'owner' } });
      await prisma.enrollment.upsert({
        where: { companyId_programId: { companyId: company.id, programId: PROGRAM_ID } },
        create: {
          companyId: company.id,
          programId: PROGRAM_ID,
          level: u.company.level,
          subStatus: u.company.subStatus,
          graduatedAt: u.company.subStatus === 'graduated' ? new Date() : null,
          history: { create: { toState: `${u.company.level}:${u.company.subStatus}`, reason: 'seed' } },
        },
        update: { level: u.company.level, subStatus: u.company.subStatus },
      });
    }
  }

  const coach = await prisma.user.findUniqueOrThrow({ where: { mobile: '09000000011' } });
  const tagged = await prisma.enrollment.findMany({ where: { programId: PROGRAM_ID, level: 'accepted' } });
  for (const e of tagged) {
    const has = await prisma.coachAssignment.findFirst({ where: { enrollmentId: e.id, coachUserId: coach.id, untilAt: null } });
    if (!has) await prisma.coachAssignment.create({ data: { enrollmentId: e.id, coachUserId: coach.id } });
  }

  console.log(`Seeded ${SEED_USERS.length} test users.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
