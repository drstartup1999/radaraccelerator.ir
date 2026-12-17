# نقطه‌ی بازبینی ۲.۱ — صفحه‌ی خانه‌ی واقعی

صفحه‌ی `/` با داده‌ی زنده: متن‌ها از بلوک محتوای «home» (ماژول cms)، برنامه‌ها از `GET /programs/public`، سؤالات متداول از جدول FAQ. متن‌های [جای‌گذار] تا رسیدن محتوای واقعی می‌مانند؛ برنامه‌ها و سؤال‌ها داده‌ی آزمایشی seed هستند. لوگو جای‌گذار است.

| حالت | دسکتاپ | تبلت | موبایل |
| --- | --- | --- | --- |
| عادی (یک برنامه با ثبت‌نام باز) | [روشن](home--desktop-light.jpg) · [تیره](home--desktop-dark.jpg) | [روشن](home--tablet-light.jpg) · [تیره](home--tablet-dark.jpg) | [روشن](home--mobile-light.jpg) · [تیره](home--mobile-dark.jpg) |
| خالی (هیچ برنامه‌ای منتشر نشده) | [روشن](empty--desktop-light.jpg) · [تیره](empty--desktop-dark.jpg) | [روشن](empty--tablet-light.jpg) · [تیره](empty--tablet-dark.jpg) | [روشن](empty--mobile-light.jpg) · [تیره](empty--mobile-dark.jpg) |
| خطا (API در دسترس نیست؛ متن پیش‌فرض می‌ماند) | [روشن](error--desktop-light.jpg) · [تیره](error--desktop-dark.jpg) | [روشن](error--tablet-light.jpg) · [تیره](error--tablet-dark.jpg) | [روشن](error--mobile-light.jpg) · [تیره](error--mobile-dark.jpg) |

همچنین: [منوی موبایل باز](menu--mobile-light.jpg) · [اسکلت بارگذاری](loading--desktop-light.jpg)

اجرای دوباره در `apps/web` با وب روی ۳۰۰۰ و API روی ۴۰۰۰:

- عادی: `PW_CHROME_PATH=/usr/bin/google-chrome npx playwright test --project=home`
- خالی: وضعیت دو برنامه‌ی seed را موقتاً `completed` کنید، با `HOME_SHOT_PREFIX=empty` اجرا کنید و برگردانید.
- خطا: یک سرور وب دوم با `API_URL` نادرست روی پورت ۳۰۰۱، و `WEB_URL=http://localhost:3001 HOME_SHOT_PREFIX=error`.
