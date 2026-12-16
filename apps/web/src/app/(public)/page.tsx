import { buttonVariants } from '@radar/ui';
import Link from 'next/link';
import { getBranding } from '@/lib/server-api';

export default async function HomePage() {
  const brand = await getBranding();
  return (
    <section className="mx-auto max-w-[1200px] px-4 pb-10 pt-16 md:px-8 md:pt-28">
      <div className="max-w-2xl">
        <span className="inline-flex items-center rounded-full border border-border bg-surface px-3 py-1 text-xs text-muted">
          اسکلت نقطه‌ی ۰.۲ — صفحه‌ی خانه در نقطه‌ی ۲.۱ طراحی می‌شود
        </span>
        <h1 className="mt-6 text-[34px] font-extrabold leading-[1.35] md:text-[52px]">{brand?.tagline ?? 'رادار'}</h1>
        <p className="mt-5 text-lg leading-9 text-muted">
          [جای‌گذار] متن معرفی از بخش مدیریت محتوا خوانده می‌شود. هیچ آمار، شریک یا نقل‌قولی بدون منبع واقعی نمایش داده نمی‌شود.
        </p>
        <div className="mt-9 flex flex-wrap gap-3">
          <Link href="/register" className={buttonVariants({ variant: 'primary' })}>ثبت‌نام شرکت</Link>
          <Link href="/programs" className={buttonVariants({ variant: 'secondary' })}>مشاهده‌ی برنامه‌ها</Link>
        </div>
      </div>
    </section>
  );
}
