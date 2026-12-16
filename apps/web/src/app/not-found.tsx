import { buttonVariants } from '@radar/ui';
import Link from 'next/link';

export default function NotFound() {
  return (
    <main id="main" className="grid min-h-dvh place-items-center px-4 text-center">
      <div>
        <div className="text-6xl font-extrabold text-border-strong tabular">۴۰۴</div>
        <h1 className="mt-4 text-2xl font-bold">این صفحه پیدا نشد</h1>
        <p className="mt-2 text-muted">ممکن است نشانی اشتباه باشد یا صفحه جابه‌جا شده باشد.</p>
        <Link href="/" className={buttonVariants({ variant: 'secondary', className: 'mt-7' })}>بازگشت به صفحه‌ی اصلی</Link>
      </div>
    </main>
  );
}
