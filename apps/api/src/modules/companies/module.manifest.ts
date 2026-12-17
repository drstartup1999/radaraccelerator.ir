import { defineModule } from '../registry/manifest.js';

export default defineModule({
  key: 'companies',
  title: 'شرکت‌ها',
  kind: 'domain',
  owns: 'شرکت، اعضای تیم، Enrollment و چرخه‌ی عمر، تگ کوچ، یادداشت‌های کوچ',
  events: ['enrollment.lifecycle_changed', 'company.member_invited', 'coach.assigned'],
  nav: [
    {
      key: 'company.profile', workspace: 'company', label: 'پروفایل شرکت و درخواست',
      description: 'اطلاعات شرکت، اعضای تیم، فرم درخواست پذیرش و سوابق پذیرش.',
      path: '/company', icon: 'building-2', order: 20,
      access: { kind: 'lifecycle', states: { registered: 'active', applicant: 'limited', participant: 'active', graduated: 'limited' } },
    },
    {
      key: 'coach.companies', workspace: 'coach', label: 'شرکت‌ها و پروفایل‌ها',
      description: 'فهرست شرکت‌های برنامه و نمای کلی هر شرکت.',
      path: '/companies', icon: 'building-2', order: 20, access: { kind: 'always' },
    },
    {
      key: 'admin.companies', workspace: 'admin', label: 'شرکت‌ها و CRM',
      description: 'مدیریت شرکت‌ها، چرخه‌ی عمر، تگ کوچ و CRM داخلی.',
      path: '/companies', icon: 'building-2', order: 40, access: { kind: 'adminPermission', anyOf: ['companies.view'] },
    },
  ],
});
