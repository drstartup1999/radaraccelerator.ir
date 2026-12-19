import { defineModule } from '../registry/manifest.js';

/** No navigation of its own (P-48): reached from «گزارش‌ها و مدیریت سیستم» with backup.manage. */
export default defineModule({
  key: 'backup',
  title: 'پشتیبان‌گیری و بازیابی',
  kind: 'core',
  owns: 'سوابق پشتیبان‌گیری، بازیابی و زمان‌بندی',
  events: [],
  nav: [],
});
