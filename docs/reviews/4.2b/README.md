# نقطه‌ی بازبینی ۴.۲ب — بخش فایل‌ها و بارگذاری مدرک

همان صفحه‌های ۴.۲ با پرسش فایل در فرم آزمایشی («[آزمایشی] کاتالوگ محصول یا معرفی‌نامه‌ی شرکت»، PDF یا تصویر، تا سه فایل). فایل‌ها داده‌ی آزمایشی‌اند.

| صفحه | دسکتاپ | تبلت | موبایل |
| --- | --- | --- | --- |
| پرسش فایل با یک فایل بارگذاری‌شده | [روشن](draft-files--desktop-light.jpg) · [تیره](draft-files--desktop-dark.jpg) | [روشن](draft-files--tablet-light.jpg) · [تیره](draft-files--tablet-dark.jpg) | [روشن](draft-files--mobile-light.jpg) · [تیره](draft-files--mobile-dark.jpg) |
| بازبینی با فایل | [روشن](review-ready--desktop-light.jpg) · [تیره](review-ready--desktop-dark.jpg) | [روشن](review-ready--tablet-light.jpg) · [تیره](review-ready--tablet-dark.jpg) | [روشن](review-ready--mobile-light.jpg) · [تیره](review-ready--mobile-dark.jpg) |
| درخواست ارسال‌شده | [روشن](submitted--desktop-light.jpg) · [تیره](submitted--desktop-dark.jpg) | [روشن](submitted--tablet-light.jpg) · [تیره](submitted--tablet-dark.jpg) | [روشن](submitted--mobile-light.jpg) · [تیره](submitted--mobile-dark.jpg) |

همچنین: [تنظیم پرسش فایل در فرم‌ساز](builder-file-question--desktop-light.jpg) · بقیه‌ی صفحه‌های ۴.۲ با همین تغییرات در همین پوشه.

## چه چیزی را بررسی کنید

- نوع فایل از محتوای آن تشخیص داده می‌شود؛ فایل متنی با نام `.pdf` رد می‌شود (P-35).
- فایل فقط برای اعضای همان شرکت و از راه سامانه دانلود می‌شود.
- بعد از ارسال، فایل‌ها جزو درخواست ثابت می‌مانند و حذف نمی‌شوند.

اجرای دوباره در `apps/web`: `PW_CHROME_PATH=/usr/bin/google-chrome npx playwright test --project=company-application`
