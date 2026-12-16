import { defineModule } from '../registry/manifest.js';

/** No navigation of its own: used by other modules or reached from shared header menus. */
export default defineModule({
  key: 'identity',
  title: 'هویت و ورود',
  kind: 'core',
  owns: 'کاربر، ورود با موبایل و OTP، نشست، تنظیمات شخصی ظاهر',
  events: ['user.signed_in'],
  nav: [],
});
