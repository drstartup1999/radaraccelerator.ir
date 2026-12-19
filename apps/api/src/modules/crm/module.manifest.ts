import { defineModule } from '../registry/manifest.js';

/** No navigation of its own (P-48/P-65): reached from «شرکت‌ها و CRM» (admin) and «شرکت‌ها و پروفایل‌ها» (coach). */
export default defineModule({
  key: 'crm',
  title: 'CRM داخلی',
  kind: 'domain',
  owns: 'سازمان‌ها، مخاطبان، پیگیری‌ها',
  events: [],
  nav: [],
});
