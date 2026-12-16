# استقرار روی گردو کلاد (D-11)

دامنه: `radaraccelerator.ir`. دو محیط جدا: **Staging** برای بازبینی هر نقطه، **Production** برای انتشار نهایی (بعد از فاز ۸).

## سرویس‌ها در هر محیط

| سرویس | نوع در گردو | ساخت | پورت | دامنه (Staging / Production) |
| --- | --- | --- | --- | --- |
| web | اپلیکیشن از Git | `apps/web/Dockerfile` (context: ریشه‌ی ریپو) | 3000 | `staging.radaraccelerator.ir` / `radaraccelerator.ir` |
| api | اپلیکیشن از Git | `apps/api/Dockerfile` (context: ریشه‌ی ریپو) | 4000 | فقط داخلی؛ web به آن وصل می‌شود |
| postgres | دیتابیس مدیریت‌شده PostgreSQL 16 | — | 5432 | داخلی |
| redis | دیتابیس مدیریت‌شده Redis 7 | — | 6379 | داخلی (از فاز ۵ لازم می‌شود) |

شاخه‌ها: Staging از `main` و Production از تگ‌های انتشار (`v*`).

## متغیرها

**api**

| متغیر | Staging | Production |
| --- | --- | --- |
| `DATABASE_URL` | آدرس PostgreSQL گردو | آدرس PostgreSQL گردو |
| `APP_ENV` | `staging` | `production` |
| `WEB_ORIGIN` | `https://staging.radaraccelerator.ir` | `https://radaraccelerator.ir` |
| `OTP_DEV_FIXED_CODE` | `11111` (تا انتخاب سرویس پیامک) | **تعریف نشود** (API بالا نمی‌آید) |
| `SEED_ON_START` | `true` (حساب‌های آزمایشی) | **تعریف نشود** |

**web**

| متغیر | مقدار |
| --- | --- |
| `API_URL` | آدرس داخلی سرویس api در گردو، مثلاً `http://api:4000` |
| `APP_ENV` | `staging` یا `production` |

## هنگام هر استقرار

- API خودش `prisma migrate deploy` را قبل از شروع اجرا می‌کند (`apps/api/start.sh`). Migrationها فقط اضافه می‌شوند؛ هیچ migration مخرب بدون تأیید hamed ادغام نمی‌شود.
- بررسی سلامت: `GET /health` روی api و `/login` روی web.
- بازگشت به نسخه‌ی قبل از پنل گردو انجام می‌شود.

## وضعیت

منتظر ساخت پروژه در گردو و اتصال ریپو توسط hamed (`docs/process/inputs-needed.md`).
