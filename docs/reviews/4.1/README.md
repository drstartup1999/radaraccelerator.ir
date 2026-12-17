# نقطه‌ی بازبینی ۴.۱ — داشبورد شرکت، پروفایل و تیم

عکس‌ها با حساب‌های آزمایشی شرکت (سطح ۱، ۲، ۳ و فارغ‌التحصیل) گرفته شده‌اند. پروفایل‌ها و اعضای تیم داده‌ی آزمایشی محلی‌اند ([آزمایشی]).

| صفحه | دسکتاپ | تبلت | موبایل |
| --- | --- | --- | --- |
| داشبورد ثبت‌نام‌شده | [روشن](dashboard-registered--desktop-light.jpg) · [تیره](dashboard-registered--desktop-dark.jpg) | [روشن](dashboard-registered--tablet-light.jpg) · [تیره](dashboard-registered--tablet-dark.jpg) | [روشن](dashboard-registered--mobile-light.jpg) · [تیره](dashboard-registered--mobile-dark.jpg) |
| داشبورد متقاضی | [روشن](dashboard-applicant--desktop-light.jpg) · [تیره](dashboard-applicant--desktop-dark.jpg) | [روشن](dashboard-applicant--tablet-light.jpg) · [تیره](dashboard-applicant--tablet-dark.jpg) | [روشن](dashboard-applicant--mobile-light.jpg) · [تیره](dashboard-applicant--mobile-dark.jpg) |
| داشبورد شرکت‌کننده | [روشن](dashboard-participant--desktop-light.jpg) · [تیره](dashboard-participant--desktop-dark.jpg) | [روشن](dashboard-participant--tablet-light.jpg) · [تیره](dashboard-participant--tablet-dark.jpg) | [روشن](dashboard-participant--mobile-light.jpg) · [تیره](dashboard-participant--mobile-dark.jpg) |
| پروفایل شرکت | [روشن](profile--desktop-light.jpg) · [تیره](profile--desktop-dark.jpg) | [روشن](profile--tablet-light.jpg) · [تیره](profile--tablet-dark.jpg) | [روشن](profile--mobile-light.jpg) · [تیره](profile--mobile-dark.jpg) |
| اعضای تیم | [روشن](team--desktop-light.jpg) · [تیره](team--desktop-dark.jpg) | [روشن](team--tablet-light.jpg) · [تیره](team--tablet-dark.jpg) | [روشن](team--mobile-light.jpg) · [تیره](team--mobile-dark.jpg) |

همچنین: [داشبورد فارغ‌التحصیل](dashboard-graduated--desktop-light.jpg) · [شرکت تازه](dashboard-new--desktop-light.jpg) · [پروفایل متقاضی، فقط تماس](profile-applicant--desktop-light.jpg) · [افزودن عضو](team-add--desktop-light.jpg) · [خطاهای پروفایل](profile-errors--mobile-light.jpg) · [تیم یک‌نفره](team-alone--mobile-light.jpg)

## چه چیزی را بررسی کنید

- داشبورد برای هر سطح محتوای خودش را دارد و فقط داده‌ی واقعی همان شرکت را نشان می‌دهد؛ امتیاز و یادداشت ارزیاب هرگز نمی‌آید.
- پروفایل چهار بخش دارد و درصد تکمیل از همان‌ها حساب می‌شود؛ متقاضی و فارغ‌التحصیل فقط راه‌های تماس را تغییر می‌دهند (P-31).
- مالک حساب اعضا را با موبایل اضافه می‌کند؛ عضو با کد یک‌بارمصرف وارد می‌شود و مدیریت اعضا ندارد (P-32).
- وظایف، جلسه‌ها و فازهای برنامه با ۶.۱ و ۶.۴ به داشبورد اضافه می‌شوند؛ فرم درخواست ۴.۲ است.

اجرای دوباره در `apps/web`: `PW_CHROME_PATH=/usr/bin/google-chrome npx playwright test --project=company-workspace`
