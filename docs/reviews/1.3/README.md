# نقطه‌ی بازبینی ۱.۳ — ۱۲ صفحه‌ی کلیدی

طرح نهایی و قابل کلیک با دیزاین سیستم ۱.۲ (D-12). داده‌ها نمونه‌اند و متن‌های محتوایی جای‌گذار هستند. لوگو جای‌گذار است.
صفحه‌ها در `/review/screens` (فقط بیرون از production). مسیر کلیک: خانه ← جزئیات برنامه ← ورود ← کد ← داشبورد شرکت ← وظایف (تست Playwright).

| # | صفحه | دسکتاپ | تبلت | موبایل |
| --- | --- | --- | --- | --- |
| 1 | صفحه‌ی خانه | [روشن](home--desktop-light.jpg) · [تیره](home--desktop-dark.jpg) | [روشن](home--tablet-light.jpg) · [تیره](home--tablet-dark.jpg) | [روشن](home--mobile-light.jpg) · [تیره](home--mobile-dark.jpg) |
| 2 | جزئیات برنامه | [روشن](program--desktop-light.jpg) · [تیره](program--desktop-dark.jpg) | [روشن](program--tablet-light.jpg) · [تیره](program--tablet-dark.jpg) | [روشن](program--mobile-light.jpg) · [تیره](program--mobile-dark.jpg) |
| 3 | ورود با موبایل | [روشن](login--desktop-light.jpg) · [تیره](login--desktop-dark.jpg) | [روشن](login--tablet-light.jpg) · [تیره](login--tablet-dark.jpg) | [روشن](login--mobile-light.jpg) · [تیره](login--mobile-dark.jpg) |
| 4 | داشبورد شرکت | [روشن](company-dashboard--desktop-light.jpg) · [تیره](company-dashboard--desktop-dark.jpg) | [روشن](company-dashboard--tablet-light.jpg) · [تیره](company-dashboard--tablet-dark.jpg) | [روشن](company-dashboard--mobile-light.jpg) · [تیره](company-dashboard--mobile-dark.jpg) |
| 5 | فرم درخواست پذیرش | [روشن](company-application--desktop-light.jpg) · [تیره](company-application--desktop-dark.jpg) | [روشن](company-application--tablet-light.jpg) · [تیره](company-application--tablet-dark.jpg) | [روشن](company-application--mobile-light.jpg) · [تیره](company-application--mobile-dark.jpg) |
| 6 | وظایف و گزارش‌دهی | [روشن](company-tasks--desktop-light.jpg) · [تیره](company-tasks--desktop-dark.jpg) | [روشن](company-tasks--tablet-light.jpg) · [تیره](company-tasks--tablet-dark.jpg) | [روشن](company-tasks--mobile-light.jpg) · [تیره](company-tasks--mobile-dark.jpg) |
| 7 | داشبورد کوچ | [روشن](coach-dashboard--desktop-light.jpg) · [تیره](coach-dashboard--desktop-dark.jpg) | [روشن](coach-dashboard--tablet-light.jpg) · [تیره](coach-dashboard--tablet-dark.jpg) | [روشن](coach-dashboard--mobile-light.jpg) · [تیره](coach-dashboard--mobile-dark.jpg) |
| 8 | ارزیابی دانش کسب‌وکار (منتور) | [روشن](mentor-evaluation--desktop-light.jpg) · [تیره](mentor-evaluation--desktop-dark.jpg) | [روشن](mentor-evaluation--tablet-light.jpg) · [تیره](mentor-evaluation--tablet-dark.jpg) | [روشن](mentor-evaluation--mobile-light.jpg) · [تیره](mentor-evaluation--mobile-dark.jpg) |
| 9 | پرونده‌ی متقاضی (شورا) | [روشن](council-applicant--desktop-light.jpg) · [تیره](council-applicant--desktop-dark.jpg) | [روشن](council-applicant--tablet-light.jpg) · [تیره](council-applicant--tablet-dark.jpg) | [روشن](council-applicant--mobile-light.jpg) · [تیره](council-applicant--mobile-dark.jpg) |
| 10 | کاربران و دسترسی‌ها | [روشن](admin-users--desktop-light.jpg) · [تیره](admin-users--desktop-dark.jpg) | [روشن](admin-users--tablet-light.jpg) · [تیره](admin-users--tablet-dark.jpg) | [روشن](admin-users--mobile-light.jpg) · [تیره](admin-users--mobile-dark.jpg) |
| 11 | ساخت برنامه | [روشن](admin-program-builder--desktop-light.jpg) · [تیره](admin-program-builder--desktop-dark.jpg) | [روشن](admin-program-builder--tablet-light.jpg) · [تیره](admin-program-builder--tablet-dark.jpg) | [روشن](admin-program-builder--mobile-light.jpg) · [تیره](admin-program-builder--mobile-dark.jpg) |
| 12 | هویت بصری | [روشن](admin-brand--desktop-light.jpg) · [تیره](admin-brand--desktop-dark.jpg) | [روشن](admin-brand--tablet-light.jpg) · [تیره](admin-brand--tablet-dark.jpg) | [روشن](admin-brand--mobile-light.jpg) · [تیره](admin-brand--mobile-dark.jpg) |

مرحله‌ی کد ورود: [login-code--desktop-light.jpg](login-code--desktop-light.jpg)

اجرای دوباره: `PW_CHROME_PATH=/usr/bin/google-chrome npx playwright test --project=screens` در `apps/web` با سرور وب روی پورت ۳۰۰۰. تست، بیرون‌زدگی افقی در هر اندازه را هم بررسی می‌کند.
