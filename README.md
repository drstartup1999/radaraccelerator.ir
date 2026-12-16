# رادار — شتاب‌دهنده‌ی آنلاین صادرات اتاق بازرگانی اصفهان

پلتفرم کامل شتاب‌دهی صادراتی رادار: سایت عمومی و پنج فضای کاری (شرکت، کوچ، منتور و ارزیاب، شورای راهبردی، ادمین) روی یک بک‌اند مشترک.

## وضعیت

در حال ساخت، فاز ۰ (پایه‌ها). اجرای محلی: [`docs/development.md`](docs/development.md). وضعیت لحظه‌ای و قدم بعدی در [`docs/process/STATUS.md`](docs/process/STATUS.md) و برنامه‌ی کامل در [`docs/process/build-plan.md`](docs/process/build-plan.md).

## مستندات

| مسیر | محتوا |
| --- | --- |
| [`docs/process/`](docs/process) | وضعیت، تاریخچه، برنامه‌ی ساخت، نقد، خواسته‌ها و ورودی‌های لازم (برای ادامه‌ی کار از هر جا) |
| [`docs/specs/`](docs/specs) | مشخصات کامل محصول (مستر پرامپت V2) به تفکیک بخش، و راهنمای دیزاین سیستم |
| [`docs/decisions.md`](docs/decisions.md) | تصمیم‌های تأییدشده، پیش‌فرض‌ها و پرسش‌های باز (بر مشخصات اولویت دارد) |
| [`docs/architecture/module-map.md`](docs/architecture/module-map.md) | نقشه‌ی ماژول‌ها و قرارداد افزودن ماژول جدید |
| [`docs/architecture/erd.md`](docs/architecture/erd.md) | مدل داده |
| [`docs/brand/`](docs/brand) | برندبوک و لوگو |
| [`docs/deployment/gerdoo.md`](docs/deployment/gerdoo.md) | استقرار روی گردو کلاد |
| [`docs/reviews/`](docs/reviews) | اسکرین‌شات‌های بازبینی هر نقطه |

## تکنولوژی

Turborepo + pnpm · Next.js 16 + React 19 · Tailwind CSS 4 · NestJS 12 (مونولیت ماژولار) · PostgreSQL 16 + Prisma 7 · Redis + BullMQ (از فاز ۵) · ذخیره‌ساز سازگار با S3 · فونت Vazirmatn · میزبانی گردو کلاد
