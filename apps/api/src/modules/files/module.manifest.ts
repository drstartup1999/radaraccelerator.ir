import { defineModule } from '../registry/manifest.js';

/** No navigation of its own: used by other modules or reached from shared header menus. */
export default defineModule({
  key: 'files',
  title: 'فایل‌ها و منابع',
  kind: 'core',
  owns: 'فایل، نسخه‌ی فایل، پیوند فایل به رکوردها، کتابخانه‌ی منابع',
  events: [],
  nav: [],
});
