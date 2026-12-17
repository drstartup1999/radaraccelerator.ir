# نقطه‌ی بازبینی ۲.۲ — فهرست و جزئیات برنامه‌ها

داده‌ها زنده‌اند (`GET /programs/public?scope=all` و `GET /programs/public/:path`)؛ سه برنامه‌ی آزمایشی seed با متن [جای‌گذار]. مراحل پذیرش، دوره‌ها و قیمت تا ساخت ماژول‌هایشان نمایش داده نمی‌شوند.

| صفحه | دسکتاپ | تبلت | موبایل |
| --- | --- | --- | --- |
| فهرست برنامه‌ها | [روشن](list--desktop-light.jpg) · [تیره](list--desktop-dark.jpg) | [روشن](list--tablet-light.jpg) · [تیره](list--tablet-dark.jpg) | [روشن](list--mobile-light.jpg) · [تیره](list--mobile-dark.jpg) |
| جزئیات، ثبت‌نام باز | [روشن](detail-open--desktop-light.jpg) · [تیره](detail-open--desktop-dark.jpg) | [روشن](detail-open--tablet-light.jpg) · [تیره](detail-open--tablet-dark.jpg) | [روشن](detail-open--mobile-light.jpg) · [تیره](detail-open--mobile-dark.jpg) |
| جزئیات، برگزارشده | [روشن](detail-completed--desktop-light.jpg) · [تیره](detail-completed--desktop-dark.jpg) | [روشن](detail-completed--tablet-light.jpg) · [تیره](detail-completed--tablet-dark.jpg) | [روشن](detail-completed--mobile-light.jpg) · [تیره](detail-completed--mobile-dark.jpg) |

همچنین: [برنامه‌ی ناموجود (۴۰۴)](not-found--desktop-light.jpg). اسکرین‌شات‌های خانه در `docs/reviews/2.1/` هم به‌روز شد (کارت‌ها حالا خلاصه دارند و به صفحه‌ی برنامه می‌روند).

اجرای دوباره در `apps/web` با وب روی ۳۰۰۰ و API روی ۴۰۰۰: `PW_CHROME_PATH=/usr/bin/google-chrome npx playwright test --project=programs`
