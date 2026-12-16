import { defineModule } from '../registry/manifest.js';

export default defineModule({
  key: 'finance',
  title: 'مالی و پرداخت‌ها',
  kind: 'domain',
  owns: 'پیشنهاد، سفارش، پیش‌فاکتور، فاکتور، تراکنش، تخفیف، مالیات، استرداد',
  events: ['order.created', 'payment.verified', 'refund.completed'],
  nav: [
    {
      key: 'admin.finance', workspace: 'admin', label: 'مالی و پرداخت‌ها',
      description: 'قیمت‌گذاری، تراکنش‌ها، فاکتورها و درگاه پرداخت.',
      path: '/finance', icon: 'wallet', order: 60, access: { kind: 'adminPermission', anyOf: ['finance.view'] },
    },
  ],
});
