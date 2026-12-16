# رادار — شتاب‌دهنده‌ی آنلاین صادرات اتاق بازرگانی اصفهان

پلتفرم کامل شتاب‌دهی صادراتی رادار: سایت عمومی و پنج فضای کاری (شرکت، کوچ، منتور و ارزیاب، شورای راهبردی، ادمین) روی یک بک‌اند مشترک.

## وضعیت

در حال ساخت، فاز ۰ (پایه‌ها). وضعیت لحظه‌ای و قدم بعدی در [`docs/process/STATUS.md`](docs/process/STATUS.md) و برنامه‌ی کامل در [`docs/process/build-plan.md`](docs/process/build-plan.md).

## مستندات

| مسیر | محتوا |
| --- | --- |
| [`docs/process/`](docs/process) | وضعیت، تاریخچه، برنامه‌ی ساخت، نقد، خواسته‌ها و ورودی‌های لازم (برای ادامه‌ی کار از هر جا) |
| [`docs/specs/`](docs/specs) | مشخصات کامل محصول (مستر پرامپت V2) به تفکیک بخش، و راهنمای دیزاین سیستم |
| [`docs/decisions.md`](docs/decisions.md) | تصمیم‌های تأییدشده، پیش‌فرض‌ها و پرسش‌های باز (بر مشخصات اولویت دارد) |
| [`docs/architecture/module-map.md`](docs/architecture/module-map.md) | نقشه‌ی ماژول‌ها و قرارداد افزودن ماژول جدید |
| [`docs/architecture/erd.md`](docs/architecture/erd.md) | مدل داده |
| [`docs/brand/`](docs/brand) | برندبوک و لوگو |

## تکنولوژی (پیشنهادی)

Turborepo + pnpm · Next.js + React · Tailwind CSS + shadcn/ui · NestJS (مونولیت ماژولار) · PostgreSQL + Prisma · Redis + BullMQ · ذخیره‌ساز سازگار با S3 · فونت Vazirmatn
