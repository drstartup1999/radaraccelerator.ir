import { defineModule } from '../registry/manifest.js';

export default defineModule({
  key: 'reporting',
  title: 'گزارش‌ها و مدیریت سیستم',
  kind: 'domain',
  owns: 'گزارش‌ساز، ورود و خروج داده، پشتیبان‌گیری، Audit Log (خواندن)',
  events: [],
  nav: [
    {
      key: 'admin.reports', workspace: 'admin', label: 'گزارش‌ها و مدیریت سیستم',
      description: 'گزارش‌ها، تاریخچه‌ی فعالیت، ورود و خروج داده، پشتیبان‌گیری و تنظیمات سیستم.',
      path: '/reports', icon: 'settings', order: 80, access: { kind: 'adminPermission', anyOf: ['reports.view', 'templates.view', 'system.manage', 'backup.manage'] },
    },
  ],
});
