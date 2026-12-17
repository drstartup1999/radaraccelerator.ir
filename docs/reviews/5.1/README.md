# نقطه‌ی بازبینی ۵.۱ — فضای کوچ: داشبورد، شرکت‌ها، نمای کلی شرکت

با حساب کوچ آزمایشی (۰۹۰۰۰۰۰۰۰۱۱). شرکت‌ها، یادداشت‌ها و فایل‌ها داده‌ی آزمایشی‌اند.

| صفحه | دسکتاپ | تبلت | موبایل |
| --- | --- | --- | --- |
| داشبورد کوچ | [روشن](dashboard--desktop-light.jpg) · [تیره](dashboard--desktop-dark.jpg) | [روشن](dashboard--tablet-light.jpg) · [تیره](dashboard--tablet-dark.jpg) | [روشن](dashboard--mobile-light.jpg) · [تیره](dashboard--mobile-dark.jpg) |
| شرکت‌ها | [روشن](companies--desktop-light.jpg) · [تیره](companies--desktop-dark.jpg) | [روشن](companies--tablet-light.jpg) · [تیره](companies--tablet-dark.jpg) | [روشن](companies--mobile-light.jpg) · [تیره](companies--mobile-dark.jpg) |
| نمای کلی شرکت | [روشن](company-overview--desktop-light.jpg) · [تیره](company-overview--desktop-dark.jpg) | [روشن](company-overview--tablet-light.jpg) · [تیره](company-overview--tablet-dark.jpg) | [روشن](company-overview--mobile-light.jpg) · [تیره](company-overview--mobile-dark.jpg) |

همچنین (روشن، دسکتاپ و موبایل): [فقط متقاضیان](companies-admission--desktop-light.jpg) · [جست‌وجوی بی‌نتیجه](companies-empty--desktop-light.jpg) · [داشبورد کوچی بدون شرکت تگ‌شده](dashboard-other-coach--desktop-light.jpg)

## چه چیزی را بررسی کنید

- هر کوچ همه‌ی شرکت‌های برنامه‌های خودش را از ارسال درخواست به بعد می‌بیند؛ «شرکت من» یعنی مدیر او را به تیم آن شرکت تگ کرده است (P-37، D-05، D-06).
- یادداشت داخلی را شرکت نمی‌بیند؛ یادداشت‌های داشبورد فقط برای خود کوچ است.
- وظایف، گزارش‌ها، جلسات و ارزیابی‌ها با ماژول‌های خودشان به همین صفحه‌ها اضافه می‌شوند.

اجرای دوباره در `apps/web`: `PW_CHROME_PATH=/usr/bin/google-chrome npx playwright test --project=coach-workspace`
