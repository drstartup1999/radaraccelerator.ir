import { defineModule } from '../registry/manifest.js';

/** No navigation of its own: used by other modules or reached from shared header menus. */
export default defineModule({
  key: 'forms',
  title: 'فرم‌ساز',
  kind: 'core',
  owns: 'قالب فرم، نسخه‌ی فرم، قواعد امتیازدهی و آستانه',
  events: [],
  nav: [],
});
