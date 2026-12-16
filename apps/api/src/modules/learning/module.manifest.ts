import { defineModule } from '../registry/manifest.js';

export default defineModule({
  key: 'learning',
  title: 'آموزش',
  kind: 'domain',
  owns: 'دوره، درس، پیشرفت آموزشی، آزمون، ویدئو',
  events: ['course.completed', 'lesson.completed'],
  nav: [
    {
      key: 'company.learning', workspace: 'company', label: 'برنامه و آموزش',
      description: 'نقشه‌ی راه برنامه‌ی شتاب‌دهی، دوره‌ها و منابع آموزشی و پیشرفت یادگیری.',
      path: '/program', icon: 'graduation-cap', order: 30,
      access: {
        kind: 'lifecycle',
        states: { registered: 'preview', applicant: 'preview', participant: 'active', graduated: 'archived' },
        gates: {
          registered: {
            reason: 'دسترسی کامل به دوره‌ها و منابع آموزشی شتاب‌دهنده بعد از پذیرش در برنامه‌ی رادار فعال می‌شود.',
            requirement: 'شرکت‌کننده‌ی پذیرفته‌شده در برنامه',
            steps: ['تکمیل پروفایل شرکت', 'ارسال درخواست پذیرش', 'گذراندن مراحل ارزیابی'],
          },
          applicant: {
            reason: 'درخواست شما در حال ارزیابی است. دوره‌ها بعد از پذیرش در برنامه باز می‌شوند.',
            requirement: 'شرکت‌کننده‌ی پذیرفته‌شده در برنامه',
            steps: ['انجام کارهای باقی‌مانده‌ی پذیرش', 'دریافت نتیجه‌ی پذیرش'],
          },
          graduated: {
            reason: 'برنامه‌ی شما به پایان رسیده است. سوابق یادگیری قابل مشاهده است، اما فعالیت جدید فقط در دوره‌ی مشارکت فعال ممکن است.',
            requirement: 'شرکت‌کننده‌ی فعال',
            steps: [],
          },
        },
      },
    },
  ],
});
