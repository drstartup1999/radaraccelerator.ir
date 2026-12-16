import { defineModule } from '../registry/manifest.js';

export default defineModule({
  key: 'admission',
  title: 'پذیرش و ارزیابی',
  kind: 'domain',
  owns: 'درخواست، اسنپ‌شات، ارزیابی‌ها، نتیجه‌ی خودکار، شرایط پذیرش مشروط',
  events: ['application.submitted', 'evaluation.submitted', 'admission.decided'],
  nav: [
    {
      key: 'coach.admission', workspace: 'coach', label: 'پذیرش و ارزیابی',
      description: 'بررسی رزومه، مصاحبه‌ی اولیه و پیگیری متقاضیان.',
      path: '/admission', icon: 'clipboard-check', order: 30, access: { kind: 'always' },
    },
    {
      key: 'mentor.evaluations', workspace: 'mentor', label: 'ارزیابی‌ها و گزارش‌ها',
      description: 'ارزیابی‌های محول‌شده و گزارش‌های ثبت‌شده.',
      path: '/evaluations', icon: 'file-text', order: 40, access: { kind: 'roles', anyOf: ['mentor', 'evaluator'] },
    },
    {
      key: 'council.admission', workspace: 'council', label: 'پذیرش و ارزیابی متقاضیان',
      description: 'امتیازدهی مستقل به متقاضیان و جلسات شورا.',
      path: '/admission', icon: 'scale', order: 20, access: { kind: 'always' },
    },
  ],
});
