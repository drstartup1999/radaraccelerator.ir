# اجرای محلی

پیش‌نیاز: Node 22، pnpm 10، Docker (یا PostgreSQL 16 محلی).

```bash
cp .env.example .env
pnpm install
pnpm db:up                 # PostgreSQL و Redis با Docker
pnpm --filter @radar/db generate
pnpm db:migrate            # ساخت جدول‌ها
pnpm db:seed               # حساب‌های آزمایشی (docs/process/test-accounts.md)
pnpm --filter @radar/contracts build && pnpm --filter @radar/db build
pnpm --filter @radar/api dev   # http://localhost:4000
pnpm --filter @radar/web dev   # http://localhost:3000
```

## تست

| دستور | چه چیزی |
| --- | --- |
| `pnpm --filter @radar/contracts test` | اعتبارسنجی موبایل و کد |
| `pnpm --filter @radar/api test` | ماتریس دسترسی موتور قابلیت + تست یکپارچه‌ی API روی دیتابیس `radar_test` |
| `pnpm e2e --project=flows` | سناریوهای مرورگر (API باید با `OTP_RESEND_SECONDS=0` اجرا شود) |
| `CHECKPOINT=0.2 pnpm e2e --project=screenshots` | اسکرین‌شات‌های بازبینی در `docs/reviews/<checkpoint>/` |

اگر مرورگر Playwright دانلود نمی‌شود: `PW_CHROME_PATH=/path/to/chrome`.

## ساختار

```
apps/api        NestJS 12 (ESM) — ماژول‌ها در src/modules/<name>
apps/web        Next.js 16 — فضاها در src/app/(workspaces)
packages/contracts  تایپ‌ها و Zod Schema مشترک
packages/db         Prisma 7، یک فایل schema برای هر ماژول، seed
packages/ui         توکن‌های طراحی و کامپوننت‌های پایه
tools/gen-module    pnpm gen module <name>
```
