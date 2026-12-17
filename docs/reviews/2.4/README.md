# نقطه‌ی بازبینی ۲.۴ — ورود، ثبت‌نام شرکت و بازیابی دسترسی

طرح از صفحه‌ی ورود ۱.۳ آمده است: پنل آبی با هندسه‌ی شِورونی در دسکتاپ، ستون فرم در همه‌ی اندازه‌ها. کد تأیید در ۵ کادر جدا وارد می‌شود (ارقام فارسی، چسباندن و پرشدن خودکار پیامک).

| صفحه | دسکتاپ | تبلت | موبایل |
| --- | --- | --- | --- |
| ورود به رادار | [روشن](login--desktop-light.jpg) · [تیره](login--desktop-dark.jpg) | [روشن](login--tablet-light.jpg) · [تیره](login--tablet-dark.jpg) | [روشن](login--mobile-light.jpg) · [تیره](login--mobile-dark.jpg) |
| ثبت‌نام شرکت (با برنامه‌ی انتخاب‌شده) | [روشن](register--desktop-light.jpg) · [تیره](register--desktop-dark.jpg) | [روشن](register--tablet-light.jpg) · [تیره](register--tablet-dark.jpg) | [روشن](register--mobile-light.jpg) · [تیره](register--mobile-dark.jpg) |
| بازیابی دسترسی | [روشن](forgot-password--desktop-light.jpg) · [تیره](forgot-password--desktop-dark.jpg) | [روشن](forgot-password--tablet-light.jpg) · [تیره](forgot-password--tablet-dark.jpg) | [روشن](forgot-password--mobile-light.jpg) · [تیره](forgot-password--mobile-dark.jpg) |

## حالت‌های فرم

| حالت | دسکتاپ | موبایل |
| --- | --- | --- |
| خطای فیلدها | [روشن](register-errors--desktop-light.jpg) · [تیره](register-errors--desktop-dark.jpg) | [روشن](register-errors--mobile-light.jpg) · [تیره](register-errors--mobile-dark.jpg) |
| مرحله‌ی کد | [روشن](register-code--desktop-light.jpg) · [تیره](register-code--desktop-dark.jpg) | [روشن](register-code--mobile-light.jpg) · [تیره](register-code--mobile-dark.jpg) |
| کد اشتباه | [روشن](login-wrong-code--desktop-light.jpg) · [تیره](login-wrong-code--desktop-dark.jpg) | [روشن](login-wrong-code--mobile-light.jpg) · [تیره](login-wrong-code--mobile-dark.jpg) |
| شماره‌ای که حساب دارد | [روشن](register-existing--desktop-light.jpg) · [تیره](register-existing--desktop-dark.jpg) | [روشن](register-existing--mobile-light.jpg) · [تیره](register-existing--mobile-dark.jpg) |

## چه چیزی را بررسی کنید

- ثبت‌نام فقط نام، نام شرکت یا تیم و موبایل می‌خواهد؛ بقیه‌ی اطلاعات شرکت در فرم درخواست پذیرش (فاز ۴) پرسیده می‌شود.
- اگر از صفحه‌ی یک برنامه‌ی باز آمده باشید، نام برنامه بالای فرم می‌آید. ثبت خود درخواست برنامه در ۴.۲ ساخته می‌شود.
- متن قوانین و حریم خصوصی نوشته نشده و تیک پذیرش آن عمداً گذاشته نشد تا متن واقعی برسد.
- چون ورود رمز ندارد، «بازیابی رمز» به راهنمای بازیابی دسترسی تبدیل شد (P-14).

اجرای دوباره در `apps/web` با وب روی ۳۰۰۰ و API روی ۴۰۰۰: `PW_CHROME_PATH=/usr/bin/google-chrome npx playwright test --project=auth`
