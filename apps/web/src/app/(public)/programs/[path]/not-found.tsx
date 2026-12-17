import { buttonVariants } from '@radar/ui';
import Link from 'next/link';

export default function ProgramNotFound() {
  return (
    <div className="mx-auto max-w-[640px] px-5 py-24 text-center">
      <div className="text-6xl font-extrabold text-border-strong tabular">۴۰۴</div>
      <h1 className="mt-4 text-2xl font-bold">این برنامه پیدا نشد</h1>
      <p className="mt-2 leading-8 text-muted">ممکن است نشانی اشتباه باشد یا برنامه هنوز منتشر نشده باشد.</p>
      <Link href="/programs" className={buttonVariants({ variant: 'secondary', className: 'mt-7' })}>دیدن همه‌ی برنامه‌ها</Link>
    </div>
  );
}
