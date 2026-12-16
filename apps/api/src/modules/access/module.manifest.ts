import { defineModule } from '../registry/manifest.js';

export default defineModule({
  key: 'access',
  title: 'کاربران و دسترسی‌ها',
  kind: 'core',
  owns: 'نقش، مجوز جزئی ادمین، محاسبه‌ی وضعیت ماژول‌ها',
  events: ['role.granted', 'role.revoked'],
  nav: [
    {
      key: 'admin.users', workspace: 'admin', label: 'کاربران و دسترسی‌ها',
      description: 'کاربران، نقش‌ها، حساب‌های ادمین و مجوزهای جزئی.',
      path: '/users', icon: 'shield-check', order: 30, access: { kind: 'adminPermission', anyOf: ['users.view'] },
    },
  ],
});
