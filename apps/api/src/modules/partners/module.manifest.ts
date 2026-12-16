import { defineModule } from '../registry/manifest.js';

/** No navigation of its own: used by other modules or reached from shared header menus. */
export default defineModule({
  key: 'partners',
  title: 'شرکا',
  kind: 'domain',
  owns: 'شرکا، دسته‌ها، درخواست معرفی',
  events: [],
  nav: [],
});
