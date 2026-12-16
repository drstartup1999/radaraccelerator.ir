import { defineModule } from '../registry/manifest.js';

export default defineModule({
  key: 'support',
  title: 'پشتیبانی و ارتباطات',
  kind: 'domain',
  owns: 'تیکت، پیام تیکت، دسته، ساعات کاری',
  events: ['ticket.created', 'ticket.replied', 'ticket.closed'],
  nav: [
    {
      key: 'admin.support', workspace: 'admin', label: 'پشتیبانی و ارتباطات',
      description: 'تیکت‌ها، اعلان‌ها و تنظیمات ارتباطی.',
      path: '/support', icon: 'life-buoy', order: 70, access: { kind: 'adminPermission', anyOf: ['support.view'] },
    },
  ],
});
