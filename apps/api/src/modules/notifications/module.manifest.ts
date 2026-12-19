import { defineModule } from '../registry/manifest.js';

/** No navigation of its own: used by other modules or reached from shared header menus. */
export default defineModule({
  key: 'notifications',
  title: 'اعلان‌ها',
  kind: 'core',
  owns: 'اعلان‌های درون‌برنامه‌ای هر کاربر (از رویدادهای دامنه)، قالب‌ها، کانال‌ها، تاریخچه‌ی ارسال',
  events: [],
  nav: [],
});
