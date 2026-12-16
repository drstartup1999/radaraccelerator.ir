import { defineModule } from '../registry/manifest.js';

export default defineModule({
  key: 'calendar',
  title: 'تقویم یکپارچه',
  kind: 'core',
  owns: 'رویداد، شرکت‌کنندگان، نوع رویداد، تشخیص تداخل زمانی',
  events: ['event.scheduled', 'event.rescheduled', 'event.cancelled'],
  nav: [
    {
      key: 'coach.meetings', workspace: 'coach', label: 'جلسات و هماهنگی',
      description: 'تقویم، جلسات و هماهنگی با شرکت‌ها و منتورها.',
      path: '/meetings', icon: 'calendar-days', order: 50, access: { kind: 'always' },
    },
  ],
});
