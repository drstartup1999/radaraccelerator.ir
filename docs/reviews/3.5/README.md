# نقطه‌ی بازبینی ۳.۵ — وب‌سایت و محتوا، هویت بصری، فرم تماس

عکس‌ها با حساب مدیر ارشد آزمایشی گرفته شده‌اند. مطلب‌ها، پیام‌ها و متن‌ها داده‌ی آزمایشی محلی‌اند ([آزمایشی]/[جای‌گذار]).

| صفحه | دسکتاپ | تبلت | موبایل |
| --- | --- | --- | --- |
| صفحه‌های سایت | [روشن](pages--desktop-light.jpg) · [تیره](pages--desktop-dark.jpg) | [روشن](pages--tablet-light.jpg) · [تیره](pages--tablet-dark.jpg) | [روشن](pages--mobile-light.jpg) · [تیره](pages--mobile-dark.jpg) |
| ویرایش صفحه‌ی خانه | [روشن](page-home--desktop-light.jpg) · [تیره](page-home--desktop-dark.jpg) | [روشن](page-home--tablet-light.jpg) · [تیره](page-home--tablet-dark.jpg) | [روشن](page-home--mobile-light.jpg) · [تیره](page-home--mobile-dark.jpg) |
| اخبار و بلاگ | [روشن](news--desktop-light.jpg) · [تیره](news--desktop-dark.jpg) | [روشن](news--tablet-light.jpg) · [تیره](news--tablet-dark.jpg) | [روشن](news--mobile-light.jpg) · [تیره](news--mobile-dark.jpg) |
| ویرایش مطلب | [روشن](article--desktop-light.jpg) · [تیره](article--desktop-dark.jpg) | [روشن](article--tablet-light.jpg) · [تیره](article--tablet-dark.jpg) | [روشن](article--mobile-light.jpg) · [تیره](article--mobile-dark.jpg) |
| سؤالات متداول | [روشن](faq--desktop-light.jpg) · [تیره](faq--desktop-dark.jpg) | [روشن](faq--tablet-light.jpg) · [تیره](faq--tablet-dark.jpg) | [روشن](faq--mobile-light.jpg) · [تیره](faq--mobile-dark.jpg) |
| صندوق پیام | [روشن](messages--desktop-light.jpg) · [تیره](messages--desktop-dark.jpg) | [روشن](messages--tablet-light.jpg) · [تیره](messages--tablet-dark.jpg) | [روشن](messages--mobile-light.jpg) · [تیره](messages--mobile-dark.jpg) |
| هویت بصری | [روشن](brand--desktop-light.jpg) · [تیره](brand--desktop-dark.jpg) | [روشن](brand--tablet-light.jpg) · [تیره](brand--tablet-dark.jpg) | [روشن](brand--mobile-light.jpg) · [تیره](brand--mobile-dark.jpg) |
| فرم تماس در سایت | [روشن](contact-public--desktop-light.jpg) · [تیره](contact-public--desktop-dark.jpg) | [روشن](contact-public--tablet-light.jpg) · [تیره](contact-public--tablet-dark.jpg) | [روشن](contact-public--mobile-light.jpg) · [تیره](contact-public--mobile-dark.jpg) |

همچنین: [ویرایش صفحه‌ی تماس](page-contact--desktop-light.jpg) · [مطلب تازه](article-new--desktop-light.jpg) · [منابع](resources--desktop-light.jpg) · [پنجره‌ی ویرایش سؤال](faq-dialog--desktop-light.jpg) · [رنگ کم‌کنتراست](brand-contrast-error--desktop-light.jpg) · [خطاهای فرم تماس](contact-errors--mobile-light.jpg) · [پیام فرستاده شد](contact-sent--mobile-light.jpg) · [صندوق خالی](messages-empty--mobile-light.jpg)

## چه چیزی را بررسی کنید

- «انتشار» هر صفحه نسخه‌ی تازه می‌سازد و نسخه‌های قبلی در تاریخچه می‌مانند و دوباره منتشر می‌شوند.
- مطلب با زمان آینده «زمان‌بندی‌شده» است و تا آن موقع در سایت دیده نمی‌شود؛ مطلب حذف نمی‌شود، بایگانی می‌شود (P-29).
- پیام‌های فرم تماس در «پیام‌ها» می‌آیند؛ یادداشت داخلی برای فرستنده نمی‌رود (P-30).
- هویت بصری مجوز جدا دارد و رنگی که نوشته‌ی رویش خوانا نباشد ذخیره نمی‌شود. لوگوها فقط‌خواندنی‌اند تا فایل‌های رسمی برسند.

اجرای دوباره در `apps/web`: `PW_CHROME_PATH=/usr/bin/google-chrome npx playwright test --project=admin-content` (API محلی با `CONTACT_MAX_PER_IP_HOUR=10000`).
