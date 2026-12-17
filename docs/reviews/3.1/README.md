# نقطه‌ی بازبینی ۳.۱ — کاربران، نقش‌ها و مجوزهای پنل ادمین

عکس‌ها با حساب مدیر کل گرفته شده‌اند. فهرست کاربران داده‌ی آزمایشی محلی است.

| صفحه | دسکتاپ | تبلت | موبایل |
| --- | --- | --- | --- |
| فهرست کاربران | [روشن](users--desktop-light.jpg) · [تیره](users--desktop-dark.jpg) | [روشن](users--tablet-light.jpg) · [تیره](users--tablet-dark.jpg) | [روشن](users--mobile-light.jpg) · [تیره](users--mobile-dark.jpg) |
| کاربر مدیر (مدیر مالی) | [روشن](user-admin--desktop-light.jpg) · [تیره](user-admin--desktop-dark.jpg) | [روشن](user-admin--tablet-light.jpg) · [تیره](user-admin--tablet-dark.jpg) | [روشن](user-admin--mobile-light.jpg) · [تیره](user-admin--mobile-dark.jpg) |
| کاربر کوچ | [روشن](user-coach--desktop-light.jpg) · [تیره](user-coach--desktop-dark.jpg) | [روشن](user-coach--tablet-light.jpg) · [تیره](user-coach--tablet-dark.jpg) | [روشن](user-coach--mobile-light.jpg) · [تیره](user-coach--mobile-dark.jpg) |
| کاربر جدید | [روشن](user-new--desktop-light.jpg) · [تیره](user-new--desktop-dark.jpg) | [روشن](user-new--tablet-light.jpg) · [تیره](user-new--tablet-dark.jpg) | [روشن](user-new--mobile-light.jpg) · [تیره](user-new--mobile-dark.jpg) |
| پروفایل‌های مجوز | [روشن](profiles--desktop-light.jpg) · [تیره](profiles--desktop-dark.jpg) | [روشن](profiles--tablet-light.jpg) · [تیره](profiles--tablet-dark.jpg) | [روشن](profiles--mobile-light.jpg) · [تیره](profiles--mobile-dark.jpg) |
| ویرایش پروفایل | [روشن](profile-edit--desktop-light.jpg) · [تیره](profile-edit--desktop-dark.jpg) | [روشن](profile-edit--tablet-light.jpg) · [تیره](profile-edit--tablet-dark.jpg) | [روشن](profile-edit--mobile-light.jpg) · [تیره](profile-edit--mobile-dark.jpg) |

همچنین: [پنجره‌ی تأیید غیرفعال کردن](status-dialog--desktop-light.jpg) · [جست‌وجوی بی‌نتیجه](users-empty--mobile-light.jpg) · [خطاهای فرم کاربر جدید](user-new-errors--mobile-light.jpg)

## چه چیزی را بررسی کنید

- دسترسی هر مدیر جمع پروفایل‌های اوست؛ ماتریس سه ستون دارد: دیدن، مدیریت، اقدام حساس (P-16).
- مدیر کاربران (09000000023) کوچ و منتور می‌سازد اما حساب مدیرها و پروفایل‌ها برایش فقط‌خواندنی است.
- حساب حذف نمی‌شود؛ غیرفعال یا بایگانی می‌شود و کاربر فوراً از همه‌ی دستگاه‌ها خارج می‌شود.

اجرای دوباره در `apps/web`: `PW_CHROME_PATH=/usr/bin/google-chrome npx playwright test --project=admin-users`
