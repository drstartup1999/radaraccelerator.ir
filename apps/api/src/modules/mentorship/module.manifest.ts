import { defineModule } from '../registry/manifest.js';

export default defineModule({
  key: 'mentorship',
  title: 'منتورینگ و ارتباطات',
  kind: 'domain',
  owns: 'پروفایل منتور، درخواست منتورینگ، جلسات و گزارش جلسه، اطلاعات کوچ',
  events: ['mentorship.requested', 'mentorship.decided', 'session.reported'],
  nav: [
    {
      key: 'company.communication', workspace: 'company', label: 'ارتباطات و منتورینگ',
      description: 'اطلاعات کوچ، درخواست و جلسات منتورینگ، اطلاعیه‌ها و دایرکتوری شرکا.',
      path: '/communication', icon: 'messages-square', order: 50,
      access: {
        kind: 'lifecycle',
        states: { registered: 'locked', applicant: 'limited', participant: 'active', graduated: 'limited' },
        gates: {
          registered: {
            reason: 'ارتباط با کوچ و منتورها بعد از ارسال درخواست پذیرش فعال می‌شود.',
            requirement: 'متقاضی در حال ارزیابی',
            steps: ['تکمیل پروفایل شرکت', 'ارسال درخواست پذیرش'],
          },
        },
      },
    },
    {
      key: 'mentor.companies', workspace: 'mentor', label: 'شرکت‌ها و تخصیص‌ها',
      description: 'شرکت‌هایی که منتورینگ آن‌ها با شماست.',
      path: '/companies', icon: 'handshake', order: 20, access: { kind: 'roles', anyOf: ['mentor'] },
    },
    {
      key: 'mentor.sessions', workspace: 'mentor', label: 'منتورینگ و جلسات',
      description: 'درخواست‌های منتورینگ، جلسات و گزارش جلسه.',
      path: '/sessions', icon: 'calendar-days', order: 30, access: { kind: 'roles', anyOf: ['mentor'] },
    },
  ],
});
