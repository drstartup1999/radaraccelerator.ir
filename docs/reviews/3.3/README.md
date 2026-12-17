# نقطه‌ی بازبینی ۳.۳ — فرم‌ساز و قالب‌های فرم و ارزیابی

عکس‌ها با حساب مدیر ارشد آزمایشی گرفته شده‌اند. همه‌ی قالب‌ها، پرسش‌ها و وزن‌ها داده‌ی آزمایشی محلی‌اند ([آزمایشی]/[جای‌گذار]).

| صفحه | دسکتاپ | تبلت | موبایل |
| --- | --- | --- | --- |
| فهرست قالب‌ها | [روشن](templates--desktop-light.jpg) · [تیره](templates--desktop-dark.jpg) | [روشن](templates--tablet-light.jpg) · [تیره](templates--tablet-dark.jpg) | [روشن](templates--mobile-light.jpg) · [تیره](templates--mobile-dark.jpg) |
| فرم‌ساز (یک معیار باز) | [روشن](builder--desktop-light.jpg) · [تیره](builder--desktop-dark.jpg) | [روشن](builder--tablet-light.jpg) · [تیره](builder--tablet-dark.jpg) | [روشن](builder--mobile-light.jpg) · [تیره](builder--mobile-dark.jpg) |
| پیش‌نمایش با امتیاز وزنی | [روشن](preview--desktop-light.jpg) · [تیره](preview--desktop-dark.jpg) | [روشن](preview--tablet-light.jpg) · [تیره](preview--tablet-dark.jpg) | [روشن](preview--mobile-light.jpg) · [تیره](preview--mobile-dark.jpg) |
| نسخه‌ها | [روشن](versions--desktop-light.jpg) · [تیره](versions--desktop-dark.jpg) | [روشن](versions--tablet-light.jpg) · [تیره](versions--tablet-dark.jpg) | [روشن](versions--mobile-light.jpg) · [تیره](versions--mobile-dark.jpg) |

همچنین: [گزارش‌ها و مدیریت سیستم](reports--desktop-light.jpg) · [انتخاب نوع پرسش](palette--desktop-light.jpg) · [انتخاب نوع پرسش، موبایل](palette--mobile-light.jpg) · [پنجره‌ی انتشار](publish-dialog--desktop-light.jpg) · [نمای ثابت نسخه](version--desktop-light.jpg) · [تنظیمات](settings--desktop-light.jpg) · [قالب خالی](builder-empty--desktop-light.jpg) · [قالب جدید](template-new--desktop-light.jpg) · [جست‌وجوی بی‌نتیجه](templates-empty--mobile-light.jpg)

## چه چیزی را بررسی کنید

- فرم‌ها مستقل از برنامه ساخته و در کتابخانه نگه داشته می‌شوند (§۱۰.۵)؛ در ۳.۴ مراحل پذیرش برنامه یکی از نسخه‌های منتشرشده را انتخاب می‌کنند (§۴.۵: «داخل پیکربندی فعالیت»).
- پیش‌نویس خودکار ذخیره می‌شود؛ فقط «انتشار نسخه» آن را برای برنامه‌ها قابل استفاده می‌کند و نسخه‌ی منتشرشده دیگر تغییر نمی‌کند (P-22).
- امتیاز: یک مقیاس برای هر فرم، وزن برای هر معیار، نتیجه میانگین وزنی. آستانه‌ی قبولی در ۳.۴ کنار هر مرحله‌ی پذیرش تعیین می‌شود (P-23).
- جای کتابخانه زیر «گزارش‌ها و مدیریت سیستم» است چون مشخصات آن را آن‌جا گذاشته (P-24).

اجرای دوباره در `apps/web`: `PW_CHROME_PATH=/usr/bin/google-chrome npx playwright test --project=admin-templates`
