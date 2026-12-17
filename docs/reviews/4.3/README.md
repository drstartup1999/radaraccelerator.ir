# نقطه‌ی بازبینی ۴.۳ — مدارک شرکت و صفحه‌ی قفل با قدم بعدی واقعی

شرکت‌ها و فایل‌ها داده‌ی آزمایشی‌اند.

| صفحه | دسکتاپ | تبلت | موبایل |
| --- | --- | --- | --- |
| مدارک (عمومی + فایل پیش‌نویس درخواست) | [روشن](documents--desktop-light.jpg) · [تیره](documents--desktop-dark.jpg) | [روشن](documents--tablet-light.jpg) · [تیره](documents--tablet-dark.jpg) | [روشن](documents--mobile-light.jpg) · [تیره](documents--mobile-dark.jpg) |
| صفحه‌ی قفل، شرکت تازه | [روشن](gate-registered--desktop-light.jpg) · [تیره](gate-registered--desktop-dark.jpg) | [روشن](gate-registered--tablet-light.jpg) · [تیره](gate-registered--tablet-dark.jpg) | [روشن](gate-registered--mobile-light.jpg) · [تیره](gate-registered--mobile-dark.jpg) |

همچنین (روشن، دسکتاپ و موبایل): [مدارک خالی](documents-empty--desktop-light.jpg) · [تأیید حذف](documents-delete--desktop-light.jpg) · [فارغ‌التحصیل، فقط مشاهده](documents-graduated--desktop-light.jpg) · [قفل، آماده‌ی درخواست](gate-ready-to-apply--desktop-light.jpg) · [قفل، متقاضی](gate-applicant--desktop-light.jpg) · [قفل، فارغ‌التحصیل](gate-graduated--desktop-light.jpg)

## چه چیزی را بررسی کنید

- فایل‌های فرم درخواست با برچسب همان درخواست در فهرست مدارک می‌آیند و حذف‌شدنی نیستند (P-36).
- دکمه‌ی صفحه‌ی قفل به قدم بعدی واقعی شرکت می‌رود: پروفایل ناقص → «تکمیل پروفایل»؛ پروفایل کامل → «فرم درخواست پذیرش»؛ متقاضی → «پیگیری وضعیت درخواست»؛ فارغ‌التحصیل → بدون دکمه‌ی گمراه‌کننده.

اجرای دوباره در `apps/web`: `PW_CHROME_PATH=/usr/bin/google-chrome npx playwright test --project=company-documents`
