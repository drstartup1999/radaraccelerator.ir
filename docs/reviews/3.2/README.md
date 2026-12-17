# نقطه‌ی بازبینی ۳.۲ — ساخت برنامه‌ی شتاب‌دهی مرحله‌به‌مرحله

عکس‌ها با حساب مدیر ارشد آزمایشی گرفته شده‌اند. همه‌ی برنامه‌ها و متن‌ها داده‌ی آزمایشی محلی‌اند ([آزمایشی]/[جای‌گذار]).

| صفحه | دسکتاپ | تبلت | موبایل |
| --- | --- | --- | --- |
| فهرست برنامه‌ها | [روشن](programs--desktop-light.jpg) · [تیره](programs--desktop-dark.jpg) | [روشن](programs--tablet-light.jpg) · [تیره](programs--tablet-dark.jpg) | [روشن](programs--mobile-light.jpg) · [تیره](programs--mobile-dark.jpg) |
| صفحه‌ی برنامه | [روشن](program--desktop-light.jpg) · [تیره](program--desktop-dark.jpg) | [روشن](program--tablet-light.jpg) · [تیره](program--tablet-dark.jpg) | [روشن](program--mobile-light.jpg) · [تیره](program--mobile-dark.jpg) |
| اطلاعات کلی | [روشن](setup-general--desktop-light.jpg) · [تیره](setup-general--desktop-dark.jpg) | [روشن](setup-general--tablet-light.jpg) · [تیره](setup-general--tablet-dark.jpg) | [روشن](setup-general--mobile-light.jpg) · [تیره](setup-general--mobile-dark.jpg) |
| تاریخ‌ها و ثبت‌نام | [روشن](setup-schedule--desktop-light.jpg) · [تیره](setup-schedule--desktop-dark.jpg) | [روشن](setup-schedule--tablet-light.jpg) · [تیره](setup-schedule--tablet-dark.jpg) | [روشن](setup-schedule--mobile-light.jpg) · [تیره](setup-schedule--mobile-dark.jpg) |
| ظرفیت و قیمت | [روشن](setup-capacity--desktop-light.jpg) · [تیره](setup-capacity--desktop-dark.jpg) | [روشن](setup-capacity--tablet-light.jpg) · [تیره](setup-capacity--tablet-dark.jpg) | [روشن](setup-capacity--mobile-light.jpg) · [تیره](setup-capacity--mobile-dark.jpg) |
| کارکنان و کوچ‌ها | [روشن](setup-staff--desktop-light.jpg) · [تیره](setup-staff--desktop-dark.jpg) | [روشن](setup-staff--tablet-light.jpg) · [تیره](setup-staff--tablet-dark.jpg) | [روشن](setup-staff--mobile-light.jpg) · [تیره](setup-staff--mobile-dark.jpg) |
| بازبینی و انتشار | [روشن](setup-review--desktop-light.jpg) · [تیره](setup-review--desktop-dark.jpg) | [روشن](setup-review--tablet-light.jpg) · [تیره](setup-review--tablet-dark.jpg) | [روشن](setup-review--mobile-light.jpg) · [تیره](setup-review--mobile-dark.jpg) |

همچنین: [برنامه‌ی منتشرشده](program-live--desktop-light.jpg) · [پیش‌نویس ناقص در بازبینی](setup-review-missing--desktop-light.jpg) · [برنامه‌ی جدید](program-new--desktop-light.jpg) · [خطاهای برنامه‌ی جدید](program-new-errors--mobile-light.jpg) · [پنجره‌ی انتشار](publish-dialog--desktop-light.jpg) · [جست‌وجوی بی‌نتیجه](programs-empty--mobile-light.jpg)

## چه چیزی را بررسی کنید

- مراحل ساخت مطابق طرح ۱.۳ است؛ مراحل پذیرش (۳.۴) و دوره‌ها (۶.۲) همراه با ماژول خودشان به سازنده اضافه می‌شوند.
- تاریخ‌ها شمسی وارد می‌شوند؛ ثبت‌نام تا پایان روز آخر به وقت تهران باز است.
- انتشار تا کامل شدن موارد لازم غیرفعال است (P-19). برنامه‌ی منتشرشده نمی‌تواند آن موارد را از دست بدهد.
- قیمت: پولی، رایگان یا هنوز تعیین نشده (P-20)؛ تا راه‌اندازی درگاه پرداخت در سایت نشان داده نمی‌شود.

اجرای دوباره در `apps/web`: `PW_CHROME_PATH=/usr/bin/google-chrome npx playwright test --project=admin-programs`
