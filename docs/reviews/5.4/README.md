# نقطه‌ی بازبینی ۵.۴ — شورای راهبردی و نتیجه‌ی خودکار پذیرش

با حساب‌های عضو شورای آزمایشی (۰۹۰۰۰۰۰۰۰۱۴)، عضو دوم شورا (۰۹۰۰۰۰۰۰۰۱۵) و کوچ آزمایشی (۰۹۰۰۰۰۰۰۰۱۱). فرم‌ها، شرکت‌ها و متن‌ها داده‌ی آزمایشی‌اند.

| صفحه | دسکتاپ | تبلت | موبایل |
| --- | --- | --- | --- |
| داشبورد شورا | [روشن](council-dashboard--desktop-light.jpg) · [تیره](council-dashboard--desktop-dark.jpg) | [روشن](council-dashboard--tablet-light.jpg) · [تیره](council-dashboard--tablet-dark.jpg) | [روشن](council-dashboard--mobile-light.jpg) · [تیره](council-dashboard--mobile-dark.jpg) |
| صف ارزیابی شورا | [روشن](council-queue--desktop-light.jpg) · [تیره](council-queue--desktop-dark.jpg) | [روشن](council-queue--tablet-light.jpg) · [تیره](council-queue--tablet-dark.jpg) | [روشن](council-queue--mobile-light.jpg) · [تیره](council-queue--mobile-dark.jpg) |
| پرونده‌ی متقاضی (پیش از ارزیابی) | [روشن](applicant-file--desktop-light.jpg) · [تیره](applicant-file--desktop-dark.jpg) | [روشن](applicant-file--tablet-light.jpg) · [تیره](applicant-file--tablet-dark.jpg) | [روشن](applicant-file--mobile-light.jpg) · [تیره](applicant-file--mobile-dark.jpg) |
| ارزیابی شورا در حال انجام | [روشن](council-evaluation-draft--desktop-light.jpg) · [تیره](council-evaluation-draft--desktop-dark.jpg) | [روشن](council-evaluation-draft--tablet-light.jpg) · [تیره](council-evaluation-draft--tablet-dark.jpg) | [روشن](council-evaluation-draft--mobile-light.jpg) · [تیره](council-evaluation-draft--mobile-dark.jpg) |
| پرونده با نتیجه‌ی شورا | [روشن](applicant-result--desktop-light.jpg) · [تیره](applicant-result--desktop-dark.jpg) | [روشن](applicant-result--tablet-light.jpg) · [تیره](applicant-result--tablet-dark.jpg) | [روشن](applicant-result--mobile-light.jpg) · [تیره](applicant-result--mobile-dark.jpg) |

همچنین (روشن، دسکتاپ و موبایل): [نتیجه‌دارها](council-decided--desktop-light.jpg) · [پرونده‌ی کوچ با نتیجه‌ی شورا](coach-council-result--desktop-light.jpg) · [همان در موبایل](coach-council-result--mobile-light.jpg)

## چه چیزی را بررسی کنید

- هر عضو شورا مستقل ارزیابی می‌کند و تا نتیجه حساب نشده امتیاز دیگران را نمی‌بیند (P-40).
- بعد از ثبت آخرین عضو، میانگین هر معیار، امتیاز وزنی و نتیجه (پذیرفته / مشروط / پذیرفته نشد) خودکار حساب می‌شود.
- کوچ نتیجه را می‌بیند؛ شرکت فقط «در حال بررسی» را تا اعلام نتیجه در ۵.۵.

اجرای دوباره در `apps/web`: `PW_CHROME_PATH=/usr/bin/google-chrome npx playwright test --project=council-evaluation`
