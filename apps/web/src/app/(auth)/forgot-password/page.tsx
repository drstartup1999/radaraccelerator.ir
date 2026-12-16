import { Card } from '@radar/ui';
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'بازیابی' };

export default function Page() {
  return (
    <Card className="p-6 text-center md:p-8">
      <h1 className="text-[22px] font-bold">بازیابی دسترسی</h1>
      <p className="mt-3 text-muted">[جای‌گذار] این صفحه در نقطه‌ی بازبینی ۲.۴ ساخته می‌شود.</p>
      <Link href="/login" className="mt-6 inline-block font-medium text-link hover:underline">بازگشت به ورود</Link>
    </Card>
  );
}
