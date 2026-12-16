import { defineModule } from '../registry/manifest.js';

/** No navigation of its own: used by other modules or reached from shared header menus. */
export default defineModule({
  key: 'crm',
  title: 'CRM داخلی',
  kind: 'domain',
  owns: 'سازمان‌ها، مخاطبان، پیگیری‌ها',
  events: [],
  nav: [],
});
