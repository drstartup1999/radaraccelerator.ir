# نقطه‌ی بازبینی ۳.۴ — مراحل پذیرش، آستانه‌ها، شرکت‌ها و تگ کوچ

عکس‌ها با حساب مدیر ارشد آزمایشی گرفته شده‌اند. برنامه‌ها، فرم‌ها و شرکت‌ها داده‌ی آزمایشی محلی‌اند ([آزمایشی]/[جای‌گذار]).

| صفحه | دسکتاپ | تبلت | موبایل |
| --- | --- | --- | --- |
| مراحل پذیرش در سازنده‌ی برنامه | [روشن](setup-admission--desktop-light.jpg) · [تیره](setup-admission--desktop-dark.jpg) | [روشن](setup-admission--tablet-light.jpg) · [تیره](setup-admission--tablet-dark.jpg) | [روشن](setup-admission--mobile-light.jpg) · [تیره](setup-admission--mobile-dark.jpg) |
| فهرست شرکت‌ها | [روشن](companies--desktop-light.jpg) · [تیره](companies--desktop-dark.jpg) | [روشن](companies--tablet-light.jpg) · [تیره](companies--tablet-dark.jpg) | [روشن](companies--mobile-light.jpg) · [تیره](companies--mobile-dark.jpg) |
| صفحه‌ی شرکت | [روشن](company--desktop-light.jpg) · [تیره](company--desktop-dark.jpg) | [روشن](company--tablet-light.jpg) · [تیره](company--tablet-dark.jpg) | [روشن](company--mobile-light.jpg) · [تیره](company--mobile-dark.jpg) |

همچنین: [برنامه‌ی تازه، پیش‌فرض‌ها](setup-admission-new--desktop-light.jpg) · [بازبینی و انتشار](setup-review--desktop-light.jpg) · [آستانه‌ی بیرون از مقیاس](setup-admission-error--mobile-light.jpg) · [شرکت متقاضی](company-applicant--desktop-light.jpg) · [پنجره‌ی تگ کوچ](coach-dialog--desktop-light.jpg) · [جست‌وجوی بی‌نتیجه](companies-empty--mobile-light.jpg)

## چه چیزی را بررسی کنید

- ترتیب مراحل ثابت است؛ هر برنامه فقط روشن یا خاموش می‌کند. درخواست و شورا همیشه هستند (P-25).
- حداقل امتیاز مراحل میانی اختیاری است؛ شورا دو آستانه دارد و روان‌شناختی امتیاز ندارد (P-26).
- کوچ فقط از کادر همان برنامه، فقط برای متقاضی یا شرکت‌کننده‌ی فعال؛ سابقه می‌ماند (P-27).
- کمبودهای پذیرش فعلاً مانع انتشار نیستند و در ۴.۲ مانع دریافت درخواست می‌شوند (P-28).
- CRM داخلی بخش شرکت‌ها در ۷.۴ می‌آید.

اجرای دوباره در `apps/web`: `PW_CHROME_PATH=/usr/bin/google-chrome npx playwright test --project=admin-admission`
