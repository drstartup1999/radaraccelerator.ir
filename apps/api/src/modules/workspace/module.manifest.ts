import { defineModule } from '../registry/manifest.js';

/** Core: the landing dashboard of each workspace. Each dashboard aggregates other modules' public data. */
export default defineModule({
  key: 'workspace',
  title: 'داشبوردها',
  kind: 'core',
  owns: 'داشبورد هر فضای کاری (فقط تجمیع، بدون جدول اختصاصی)',
  events: [],
  nav: [
    { key: 'company.dashboard', workspace: 'company', label: 'داشبورد', description: 'خلاصه‌ی وضعیت، قدم بعدی و اعلان‌های مهم شرکت.', path: '/dashboard', icon: 'layout-dashboard', order: 10, access: { kind: 'always' } },
    { key: 'coach.dashboard', workspace: 'coach', label: 'داشبورد', description: 'کارهای امروز، شرکت‌های نیازمند توجه و جلسات پیش رو.', path: '', icon: 'layout-dashboard', order: 10, access: { kind: 'always' } },
    { key: 'mentor.dashboard', workspace: 'mentor', label: 'داشبورد', description: 'جلسات، درخواست‌ها و ارزیابی‌های در انتظار.', path: '', icon: 'layout-dashboard', order: 10, access: { kind: 'always' } },
    { key: 'council.dashboard', workspace: 'council', label: 'داشبورد', description: 'پرونده‌های در انتظار ارزیابی و جلسات شورا.', path: '', icon: 'layout-dashboard', order: 10, access: { kind: 'always' } },
    { key: 'admin.dashboard', workspace: 'admin', label: 'داشبورد', description: 'نمای کلی برنامه‌ها، پذیرش، مالی و پشتیبانی.', path: '', icon: 'layout-dashboard', order: 10, access: { kind: 'always' } },
  ],
});
