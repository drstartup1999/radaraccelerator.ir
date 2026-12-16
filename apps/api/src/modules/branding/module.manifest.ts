import { defineModule } from '../registry/manifest.js';

/** No navigation of its own: used by other modules or reached from shared header menus. */
export default defineModule({
  key: 'branding',
  title: 'هویت بصری',
  kind: 'core',
  owns: 'توکن‌های رنگ، فونت، لوگو',
  events: ['branding.updated'],
  nav: [],
});
