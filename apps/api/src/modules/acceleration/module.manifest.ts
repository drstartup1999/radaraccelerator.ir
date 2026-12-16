import { defineModule } from '../registry/manifest.js';

export default defineModule({
  key: 'acceleration',
  title: 'شتاب‌دهی',
  kind: 'domain',
  owns: 'نقشه‌ی راه، اهداف، وظایف، تحویل‌ها، گزارش‌ها، مشکلات، ارزیابی پروژه و عملکرد',
  events: ['task.assigned', 'task.submitted', 'report.submitted', 'project_evaluation.submitted'],
  nav: [
    {
      key: 'company.tasks', workspace: 'company', label: 'وظایف و گزارش‌دهی',
      description: 'وظایف محول‌شده، تحویل کارها، گزارش‌های دوره‌ای و بازخوردها.',
      path: '/tasks', icon: 'list-checks', order: 40,
      access: {
        kind: 'lifecycle',
        states: { registered: 'locked', applicant: 'limited', participant: 'active', graduated: 'archived' },
        gates: {
          registered: {
            reason: 'وظایف و گزارش‌ها بعد از ارسال درخواست پذیرش و شروع ارزیابی فعال می‌شوند.',
            requirement: 'متقاضی در حال ارزیابی',
            steps: ['تکمیل پروفایل شرکت', 'ارسال درخواست پذیرش'],
          },
        },
      },
    },
    {
      key: 'company.performance', workspace: 'company', label: 'عملکرد و سوابق',
      description: 'شاخص‌های عملکرد، پیشرفت نسبت به اهداف و سوابق برنامه.',
      path: '/performance', icon: 'chart-line', order: 60,
      access: {
        kind: 'lifecycle',
        states: { registered: 'locked', applicant: 'locked', participant: 'active', graduated: 'archived' },
        gates: {
          registered: {
            reason: 'گزارش عملکرد بعد از پذیرش و شروع برنامه‌ی شتاب‌دهی ساخته می‌شود.',
            requirement: 'شرکت‌کننده‌ی پذیرفته‌شده در برنامه',
            steps: ['تکمیل پروفایل شرکت', 'ارسال درخواست پذیرش', 'گذراندن مراحل ارزیابی'],
          },
          applicant: {
            reason: 'گزارش عملکرد بعد از پذیرش و شروع برنامه‌ی شتاب‌دهی ساخته می‌شود.',
            requirement: 'شرکت‌کننده‌ی پذیرفته‌شده در برنامه',
            steps: ['انجام کارهای باقی‌مانده‌ی پذیرش', 'دریافت نتیجه‌ی پذیرش'],
          },
        },
      },
    },
    {
      key: 'coach.monitoring', workspace: 'coach', label: 'پایش و پیشرفت',
      description: 'نقشه‌ی راه، وظایف، گزارش‌ها و مشکلات شرکت‌ها.',
      path: '/monitoring', icon: 'activity', order: 40, access: { kind: 'always' },
    },
    {
      key: 'council.projects', workspace: 'council', label: 'ارزیابی پروژه و عملکرد',
      description: 'ارزیابی پروژه‌ها و عملکرد شرکت‌های پذیرفته‌شده.',
      path: '/projects', icon: 'folder-kanban', order: 30, access: { kind: 'always' },
    },
  ],
});
