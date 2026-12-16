import { defineModule } from '../registry/manifest.js';

/** No navigation of its own: used by other modules or reached from shared header menus. */
export default defineModule({
  key: 'audit',
  title: 'تاریخچه‌ی فعالیت',
  kind: 'core',
  owns: 'Activity Log تغییرناپذیر',
  events: [],
  nav: [],
});
