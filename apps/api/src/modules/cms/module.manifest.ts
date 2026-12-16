import { defineModule } from '../registry/manifest.js';

export default defineModule({
  key: 'cms',
  title: 'وب‌سایت و محتوا',
  kind: 'domain',
  owns: 'صفحات سایت، اخبار و بلاگ، سؤالات متداول، منابع عمومی',
  events: ['content.published'],
  nav: [
    {
      key: 'admin.content', workspace: 'admin', label: 'وب‌سایت و محتوا',
      description: 'محتوای سایت عمومی، اخبار و بلاگ، منابع آموزشی و هویت بصری.',
      path: '/content', icon: 'globe', order: 50, access: { kind: 'adminPermission', anyOf: ['content.view'] },
    },
  ],
});
