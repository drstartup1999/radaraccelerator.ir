# نقطه‌ی بازبینی ۱.۱ — سه جهت بصری

همه‌ی جهت‌ها از همان برند استفاده می‌کنند: آبی #35BDD1 با متن مشکی روی دکمه، لینک #0E7C8C، نارنجی #FFA62F فقط برای تأکید کم، زمینه‌ی #FAF9F6، فونت Vazirmatn. محتوا داده‌ی نمونه و جای‌گذار است. لوگو جای‌گذار است (لوگو بازسازی نشده).

| جهت | ایده | خانه (دسکتاپ) | داشبورد (دسکتاپ) |
| --- | --- | --- | --- |
| الف آرام | نزدیک TrustVest، خلوت، خطوط نازک | [روشن](calm-home--desktop-light.jpg) · [تیره](calm-home--desktop-dark.jpg) | [روشن](calm-dashboard--desktop-light.jpg) · [تیره](calm-dashboard--desktop-dark.jpg) |
| ب هندسی | بلوک آبی، مراحل شِورونی از هندسه‌ی لوگو، دکمه‌های مشکی | [روشن](geometric-home--desktop-light.jpg) · [تیره](geometric-home--desktop-dark.jpg) | [روشن](geometric-dashboard--desktop-light.jpg) · [تیره](geometric-dashboard--desktop-dark.jpg) |
| ج رسمی | hero و سایدبار تیره، شماره‌گذاری سرمقاله‌ای | [روشن](formal-home--desktop-light.jpg) · [تیره](formal-home--desktop-dark.jpg) | [روشن](formal-dashboard--desktop-light.jpg) · [تیره](formal-dashboard--desktop-dark.jpg) |

نام فایل‌ها: `{calm|geometric|formal}-{home|dashboard}--{desktop|tablet|mobile}-{light|dark}.jpg`.

اجرای دوباره: `PW_CHROME_PATH=/usr/bin/google-chrome npx playwright test --project=directions` در `apps/web` با سرور وب روی پورت ۳۰۰۰.
