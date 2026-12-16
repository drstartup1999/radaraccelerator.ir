# نقشه‌ی ماژول‌ها

رادار یک «مونولیت ماژولار» است: یک بک‌اند NestJS و یک اپ Next.js، اما هر قابلیت یک ماژول مستقل با مرز روشن است. ماژول‌ها فقط از طریق API عمومی یا رویداد با هم حرف می‌زنند و هرگز مستقیم به جدول ماژول دیگر دست نمی‌زنند. همین قانون است که افزودن ماژول جدید را بی‌خطر می‌کند (تصمیم D-08).

## لایه‌ها

```mermaid
flowchart TB
  subgraph WEB["Next.js — شش فضای کاری"]
    direction LR
    PUB[سایت عمومی]
    CO[شرکت]
    CH[کوچ]
    ME[منتور و ارزیاب]
    SC[شورای راهبردی]
    AD[ادمین]
  end

  subgraph DOMAIN["ماژول‌های دامنه"]
    direction LR
    PRG[programs]
    CMP[companies]
    ADM[admission]
    ACC[acceleration]
    LRN[learning]
    MNT[mentorship]
    PRT[partners]
    FIN[finance]
    SUP[support]
    CMS[cms]
    CRM[crm]
    RPT[reporting]
  end

  subgraph CORE["هسته‌ی پلتفرم (همه از آن استفاده می‌کنند)"]
    direction LR
    IAM[identity]
    ACCS[access / capability engine]
    FRM[forms]
    CAL[calendar]
    FIL[files]
    NTF[notifications]
    AUD[audit]
    REG[module registry + feature flags]
    BRD[branding]
  end

  WEB -->|API تایپ‌دار OpenAPI| ACCS
  ACCS --> DOMAIN
  DOMAIN --> CORE
```

## ماژول‌ها

| ماژول | نوع | مالک چه داده‌ای است | فضاهای استفاده‌کننده | وابسته به |
| --- | --- | --- | --- | --- |
| identity | هسته | کاربر، ورود با موبایل و OTP، نشست، تنظیمات شخصی ظاهر | همه | — |
| access | هسته | نقش، مجوز جزئی ادمین، عضویت در برنامه، محاسبه‌ی وضعیت ماژول‌ها (Active/Limited/Preview/Locked/Archived) | همه | identity، registry |
| registry | هسته | فهرست ماژول‌ها، آیتم‌های منو، Feature Flag برای هر فضا و برنامه | همه | — |
| forms | هسته | قالب فرم، نسخه‌ی فرم (JSON Schema)، قواعد امتیازدهی و آستانه | ادمین، شرکت، کوچ، منتور، شورا | audit |
| calendar | هسته | رویداد، شرکت‌کنندگان، نوع رویداد، تشخیص تداخل زمانی | پنج فضای داخلی | access، notifications |
| files | هسته | فایل، نسخه‌ی فایل، پیوند فایل به رکوردها، کتابخانه‌ی منابع آموزشی | همه | access، audit |
| notifications | هسته | قالب‌ها، کانال‌ها (درون‌برنامه، ایمیل، پیامک)، تاریخچه‌ی ارسال | همه | رویدادها |
| audit | هسته | Activity Log تغییرناپذیر | همه (خواندن محدود) | — |
| branding | هسته | توکن‌های رنگ، فونت، لوگو | همه | files |
| programs | دامنه | برنامه، مراحل پذیرش، فازها، کارکنان برنامه (فضای کوچینگ هر برنامه) | ادمین، کوچ | forms، calendar |
| companies | دامنه | شرکت، اعضای تیم، Enrollment و چرخه‌ی عمر، تگ کوچ | شرکت، کوچ، ادمین | access، files |
| admission | دامنه | درخواست، اسنپ‌شات، ارزیابی‌ها، نتیجه‌ی خودکار، شرایط پذیرش مشروط | شرکت، کوچ، منتور، شورا، ادمین | forms، companies |
| acceleration | دامنه | نقشه‌ی راه، اهداف، وظایف، تحویل‌ها، گزارش‌ها، مشکلات، ارزیابی پروژه | شرکت، کوچ، شورا | forms، calendar، files |
| learning | دامنه | دوره، درس، پیشرفت، آزمون، ویدئو (VOD) | شرکت، ادمین | files، finance |
| mentorship | دامنه | پروفایل منتور، درخواست منتورینگ، جلسات، گزارش جلسه | شرکت، کوچ، منتور | calendar |
| partners | دامنه | شرکا، دسته‌ها، درخواست معرفی | شرکت، ادمین | files |
| finance | دامنه | پیشنهاد، سفارش، پیش‌فاکتور، فاکتور، تراکنش، تخفیف، مالیات، استرداد | شرکت، ادمین، سایت عمومی | درگاه پرداخت |
| support | دامنه | تیکت، پیام تیکت، دسته، ساعات کاری | شرکت، ادمین | files، notifications |
| cms | دامنه | صفحات، اخبار و بلاگ، سؤالات متداول، منابع عمومی | سایت عمومی، ادمین | files |
| crm | دامنه | سازمان‌ها، مخاطبان، پیگیری‌ها | کوچ، ادمین | — |
| reporting | دامنه | گزارش‌ساز، ورود و خروج داده، پشتیبان‌گیری | ادمین | همه (فقط خواندن) |

## قرارداد هر ماژول

هر ماژول در پوشه‌ی خودش این‌ها را دارد و Module Registry آن را از روی `module.manifest.ts` می‌شناسد:

```
apps/api/src/modules/<name>/        ← ماژول NestJS، سرویس‌ها، کنترلرها
packages/db/prisma/<name>.prisma    ← جدول‌های خود ماژول
apps/web/src/features/<name>/       ← صفحات و کامپوننت‌های ماژول
packages/contracts/src/<name>/      ← Zod Schema و تایپ‌های مشترک
<name>/module.manifest.ts           ← نام، آیتم‌های منو، قابلیت‌ها و قواعد دسترسی، رویدادها
docs/specs/modules/<name>.md        ← مشخصه‌ی کوتاه و معیار پذیرش
```

ساخت ماژول جدید: `pnpm gen module <name>`. این دستور همه‌ی فایل‌های بالا را با الگوی استاندارد می‌سازد. بعد ماژول در پنل ادمین برای هر فضا یا برنامه روشن می‌شود.

## رویدادهای دامنه

ماژول‌ها برای هر اتفاق مهم یک رویداد منتشر می‌کنند (الگوی Outbox، در همان تراکنش دیتابیس). اعلان، Audit Log و تقویم مشترک این رویدادها هستند؛ هیچ ماژولی سیستم اعلان یا لاگ جداگانه نمی‌سازد.

نمونه‌ها: `application.submitted`، `enrollment.lifecycle_changed`، `evaluation.submitted`، `admission.decided`، `task.assigned`، `report.submitted`، `event.rescheduled`، `payment.verified`، `ticket.replied`.
