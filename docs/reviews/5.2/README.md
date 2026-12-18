# نقطه‌ی بازبینی ۵.۲ — ارزیابی کوچ: رزومه، مصاحبه‌ی اولیه، پیگیری

با حساب کوچ آزمایشی (۰۹۰۰۰۰۰۰۰۱۱) و یک شرکت متقاضی آزمایشی. فرم‌های ارزیابی، شرکت‌ها و متن‌ها داده‌ی آزمایشی‌اند.

| صفحه | دسکتاپ | تبلت | موبایل |
| --- | --- | --- | --- |
| صف پذیرش کوچ | [روشن](admission-queue--desktop-light.jpg) · [تیره](admission-queue--desktop-dark.jpg) | [روشن](admission-queue--tablet-light.jpg) · [تیره](admission-queue--tablet-dark.jpg) | [روشن](admission-queue--mobile-light.jpg) · [تیره](admission-queue--mobile-dark.jpg) |
| ارزیابی در حال انجام | [روشن](evaluation-draft--desktop-light.jpg) · [تیره](evaluation-draft--desktop-dark.jpg) | [روشن](evaluation-draft--tablet-light.jpg) · [تیره](evaluation-draft--tablet-dark.jpg) | [روشن](evaluation-draft--mobile-light.jpg) · [تیره](evaluation-draft--mobile-dark.jpg) |
| ارزیابی ثبت‌شده | [روشن](evaluation-submitted--desktop-light.jpg) · [تیره](evaluation-submitted--desktop-dark.jpg) | [روشن](evaluation-submitted--tablet-light.jpg) · [تیره](evaluation-submitted--tablet-dark.jpg) | [روشن](evaluation-submitted--mobile-light.jpg) · [تیره](evaluation-submitted--mobile-dark.jpg) |
| پرونده‌ی شرکت › پذیرش | [روشن](company-admission--desktop-light.jpg) · [تیره](company-admission--desktop-dark.jpg) | [روشن](company-admission--tablet-light.jpg) · [تیره](company-admission--tablet-dark.jpg) | [روشن](company-admission--mobile-light.jpg) · [تیره](company-admission--mobile-dark.jpg) |
| دید شرکت: درخواست | [روشن](company-application--desktop-light.jpg) · [تیره](company-application--desktop-dark.jpg) | [روشن](company-application--tablet-light.jpg) · [تیره](company-application--tablet-dark.jpg) | [روشن](company-application--mobile-light.jpg) · [تیره](company-application--mobile-dark.jpg) |

همچنین (روشن، دسکتاپ و موبایل): [همه‌ی متقاضیان](admission-all--desktop-light.jpg) · [زیر حد نصاب](admission-held--desktop-light.jpg) · [داشبورد شرکت با درخواست تکمیلی](company-dashboard--desktop-light.jpg)

## چه چیزی را بررسی کنید

- فقط مرحله‌ی فعلی و فقط با نقشی که مدیر برای آن مرحله گذاشته ارزیابی می‌شود؛ ثبت نهایی ثابت است (P-38).
- امتیاز زیر حد نصاب پرونده را برای تصمیم مدیر نگه می‌دارد؛ شرکت همچنان «در حال بررسی» می‌بیند.
- شرکت هیچ امتیاز، حد نصاب یا متن ارزیاب نمی‌بیند؛ فقط نام مراحل و درخواست‌های تکمیلی.

اجرای دوباره در `apps/web`: `PW_CHROME_PATH=/usr/bin/google-chrome npx playwright test --project=coach-evaluation`
