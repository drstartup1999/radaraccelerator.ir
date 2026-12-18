# نقطه‌ی بازبینی ۵.۳ — فضای منتور و ارزیاب در پذیرش

با حساب منتور آزمایشی (۰۹۰۰۰۰۰۰۰۱۲)، ارزیاب آزمایشی (۰۹۰۰۰۰۰۰۰۱۳) و کوچ آزمایشی (۰۹۰۰۰۰۰۰۰۱۱). فرم‌ها، شرکت‌ها و متن‌ها داده‌ی آزمایشی‌اند.

| صفحه | دسکتاپ | تبلت | موبایل |
| --- | --- | --- | --- |
| داشبورد منتور | [روشن](mentor-dashboard--desktop-light.jpg) · [تیره](mentor-dashboard--desktop-dark.jpg) | [روشن](mentor-dashboard--tablet-light.jpg) · [تیره](mentor-dashboard--tablet-dark.jpg) | [روشن](mentor-dashboard--mobile-light.jpg) · [تیره](mentor-dashboard--mobile-dark.jpg) |
| صف ارزیابی منتور | [روشن](mentor-queue--desktop-light.jpg) · [تیره](mentor-queue--desktop-dark.jpg) | [روشن](mentor-queue--tablet-light.jpg) · [تیره](mentor-queue--tablet-dark.jpg) | [روشن](mentor-queue--mobile-light.jpg) · [تیره](mentor-queue--mobile-dark.jpg) |
| ارزیابی دانش کسب‌وکار در حال انجام | [روشن](mentor-evaluation-draft--desktop-light.jpg) · [تیره](mentor-evaluation-draft--desktop-dark.jpg) | [روشن](mentor-evaluation-draft--tablet-light.jpg) · [تیره](mentor-evaluation-draft--tablet-dark.jpg) | [روشن](mentor-evaluation-draft--mobile-light.jpg) · [تیره](mentor-evaluation-draft--mobile-dark.jpg) |
| داشبورد ارزیاب | [روشن](evaluator-dashboard--desktop-light.jpg) · [تیره](evaluator-dashboard--desktop-dark.jpg) | [روشن](evaluator-dashboard--tablet-light.jpg) · [تیره](evaluator-dashboard--tablet-dark.jpg) | [روشن](evaluator-dashboard--mobile-light.jpg) · [تیره](evaluator-dashboard--mobile-dark.jpg) |
| ثبت‌شده‌های ارزیاب | [روشن](evaluator-done--desktop-light.jpg) · [تیره](evaluator-done--desktop-dark.jpg) | [روشن](evaluator-done--tablet-light.jpg) · [تیره](evaluator-done--tablet-dark.jpg) | [روشن](evaluator-done--mobile-light.jpg) · [تیره](evaluator-done--mobile-dark.jpg) |
| ارزیابی زبان ثبت‌شده | [روشن](evaluator-evaluation-submitted--desktop-light.jpg) · [تیره](evaluator-evaluation-submitted--desktop-dark.jpg) | [روشن](evaluator-evaluation-submitted--tablet-light.jpg) · [تیره](evaluator-evaluation-submitted--tablet-dark.jpg) | [روشن](evaluator-evaluation-submitted--mobile-light.jpg) · [تیره](evaluator-evaluation-submitted--mobile-dark.jpg) |
| پرونده‌ی کوچ › نتیجه‌ها | [روشن](coach-company-admission--desktop-light.jpg) · [تیره](coach-company-admission--desktop-dark.jpg) | [روشن](coach-company-admission--tablet-light.jpg) · [تیره](coach-company-admission--tablet-dark.jpg) | [روشن](coach-company-admission--mobile-light.jpg) · [تیره](coach-company-admission--mobile-dark.jpg) |

همچنین (روشن، دسکتاپ و موبایل): [ارزیابی منتور ثبت‌شده](mentor-evaluation-submitted--desktop-light.jpg) · [صف ارزیاب](evaluator-queue--desktop-light.jpg) · [ارزیابی زبان در حال انجام](evaluator-evaluation-draft--desktop-light.jpg)

## چه چیزی را بررسی کنید

- منتور فقط «دانش کسب‌وکار» و ارزیاب فقط «زبان» (و روان‌شناختی) را می‌بیند، آن هم وقتی مرحله‌ی فعلی متقاضی است و در برنامه‌ای که عضو کادرش هستند (P-39).
- در ویرایشگر، درخواست متقاضی و نتیجه‌ی مراحل قبلی برای زمینه دیده می‌شود؛ ثبت نهایی ثابت است.
- کوچ نتیجه‌ها را در پرونده‌ی شرکت فقط‌خواندنی می‌بیند؛ شرکت هیچ امتیاز یا متنی نمی‌بیند.

اجرای دوباره در `apps/web`: `PW_CHROME_PATH=/usr/bin/google-chrome npx playwright test --project=mentor-evaluation`
