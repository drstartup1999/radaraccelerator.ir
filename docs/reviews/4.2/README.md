# نقطه‌ی بازبینی ۴.۲ — فرم درخواست پذیرش

عکس‌ها با شرکت‌های تازه‌ثبت‌نام آزمایشی و فرم آزمایشی «[آزمایشی] فرم درخواست پذیرش» روی برنامه‌ی در حال ثبت‌نام گرفته شده‌اند. پرسش‌ها جای‌گذارند؛ فرم واقعی را مدیر در فرم‌ساز می‌سازد.

| صفحه | دسکتاپ | تبلت | موبایل |
| --- | --- | --- | --- |
| انتخاب برنامه (پروفایل ناقص) | [روشن](choose-program--desktop-light.jpg) · [تیره](choose-program--desktop-dark.jpg) | [روشن](choose-program--tablet-light.jpg) · [تیره](choose-program--tablet-dark.jpg) | [روشن](choose-program--mobile-light.jpg) · [تیره](choose-program--mobile-dark.jpg) |
| پیش‌نویس، بخش اول | [روشن](draft-step--desktop-light.jpg) · [تیره](draft-step--desktop-dark.jpg) | [روشن](draft-step--tablet-light.jpg) · [تیره](draft-step--tablet-dark.jpg) | [روشن](draft-step--mobile-light.jpg) · [تیره](draft-step--mobile-dark.jpg) |
| بازبینی، آماده‌ی ارسال | [روشن](review-ready--desktop-light.jpg) · [تیره](review-ready--desktop-dark.jpg) | [روشن](review-ready--tablet-light.jpg) · [تیره](review-ready--tablet-dark.jpg) | [روشن](review-ready--mobile-light.jpg) · [تیره](review-ready--mobile-dark.jpg) |
| درخواست ارسال‌شده | [روشن](submitted--desktop-light.jpg) · [تیره](submitted--desktop-dark.jpg) | [روشن](submitted--tablet-light.jpg) · [تیره](submitted--tablet-dark.jpg) | [روشن](submitted--mobile-light.jpg) · [تیره](submitted--mobile-dark.jpg) |

همچنین: [خطاهای یک بخش](draft-errors--desktop-light.jpg) · [بازبینی با موانع](review-blocked--mobile-light.jpg) · [پنجره‌ی تأیید ارسال](submit-confirm--desktop-light.jpg) · [داشبورد با پیش‌نویس](dashboard-draft--desktop-light.jpg) · [متقاضیِ بدون درخواست در سامانه](applicant-no-application--desktop-light.jpg)

## چه چیزی را بررسی کنید

- پرسش‌های «امتیاز» فرم فقط برای ارزیاب است و به شرکت نشان داده نمی‌شود (P-33).
- پاسخ‌ها خودکار ذخیره می‌شود؛ تغییر هم‌زمان دو هم‌تیمی گم نمی‌شود و پیام می‌دهد.
- ارسال فقط با پروفایل کامل و همه‌ی پرسش‌های لازم، بعد از پنجره‌ی تأیید؛ بعد از آن پاسخ‌ها و تصویر پروفایل ثابت می‌ماند و شرکت متقاضی می‌شود.
- بارگذاری مدرک با بخش فایل‌ها می‌آید (P-34).

اجرای دوباره در `apps/web`: `PW_CHROME_PATH=/usr/bin/google-chrome npx playwright test --project=company-application`
