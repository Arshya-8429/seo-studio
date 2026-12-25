# استودیو سئو

ابزار رومیزی فارسی برای بررسی سایت، تحلیل داده‌های جست‌وجو، برنامه‌ریزی محتوا و ثبت پیشرفت سئو. برنامه روی ویندوز اجرا می‌شود و داشبورد را روی نشانی محلی باز می‌کند.

## شروع

به ویندوز ۶۴ بیتی، PowerShell و Node.js نسخهٔ 22.19 یا بالاتر نیاز دارید. در پوشهٔ کلون‌شده اجرا کنید.

```powershell
.\Install.ps1
.\Start.cmd
```

نصب‌کننده وابستگی‌های Node.js و Chromium را در همان پوشه می‌گذارد. برای استفاده از Chromium موجود، متغیر `SEO_STUDIO_CHROME` را روی مسیر اجرایی آن تنظیم کنید و `.\Install.ps1 -SkipBrowser` را اجرا کنید. در صفحهٔ اصلی می‌توانید بررسی را با نمونهٔ محلی شروع کنید یا نشانی سایت خود را وارد کنید.

| بخش | کاربرد |
| --- | --- |
| بررسی فنی | عنوان و توضیحات، canonical، هدینگ‌ها، تصاویر، پیوندهای داخلی، Lighthouse CI و Web Vitals |
| داده‌های جست‌وجو | دریافت گزارش خواندنی از Search Console یا ورود CSV، ثبت عبارت و مقایسهٔ بازه‌ها |
| رشد | پژوهش کلمهٔ کلیدی، پیشنهاد کار روزانه، تحلیل صفحات، پیش‌نویس مقاله و ثبت تأثیر تغییرات |
| برنامهٔ RC6 | راهنمای فارسی، اولویت‌بندی فرصت‌ها، برنامهٔ ۹۰روزه، شاخص‌ها و خروجی برنامه |
| ابزارهای سایت | تولید JSON-LD با Next SEO و افزودن ابزارهای اختیاری برای خزش و آزمایش وردپرس |

## اتصال‌های اختیاری

- **Google Search Console**. با Python 3.11 یا بالاتر، `.\Install.ps1 -SearchConsole` را اجرا کنید. در داشبورد یک فایل OAuth دسکتاپ یا حساب سرویس مجاز برای سایت انتخاب کنید. اگر دسترسی API در دسترس نیست، خروجی CSV را از بخش Performance وارد کنید.
- **Silo**. سورس [Silo](https://github.com/nauvalazhar/silo/tree/28b6b5939ddb8c505d8e07bcfcfab4c31e972b39) را در `runtime/silo` آماده کنید و طبق راهنمای همان پروژه بسازید. داشبورد افزونه را از `runtime/silo/dist` می‌خواند. بررسی پایه با Chromium در نصب اصلی کار می‌کند.
- **Lychee**. فایل اجرایی [Lychee](https://github.com/lycheeverse/lychee/releases/tag/lychee-v0.24.2) برای Windows x64 MSVC را در `runtime/lychee/lychee-x86_64-pc-windows-msvc/lychee.exe` بگذارید تا بررسی خودکار پیوندها به گزارش اضافه شود.
- **SEOnaut**. بستهٔ ZIP نسخهٔ 11.4 از MariaDB را در `runtime/database` باز کنید. سورس [SEOnaut](https://github.com/StJudeWasHere/seonaut/tree/a67387fe63a291be2ba49dd02399f20e453eb8b5) را در `runtime/seonaut` بگذارید و از همان پوشه با Go نسخهٔ 1.25 دستور `go build -trimpath -o seonaut.exe .` را اجرا کنید. سپس در ریشهٔ استودیو `node services.cjs seo` را بزنید.
- **کارگاه‌های وردپرس**. MariaDB را مطابق بند بالا آماده کنید. PHP 8.3 NTS برای Windows x64 و فایل `cacert.pem` را در `runtime/php`، وردپرس را در `runtime/wordpress` و WP-CLI را در `runtime/wp-cli.phar` بگذارید. برای نصب تازه، `support/wp-config.php` را به `runtime/wordpress/wp-config.php` کپی کنید. افزونه‌های Rank Math، Site Kit، Yoast، Redirection و WebP Uploads را طبق چیدمان پوشه‌های وردپرس در `runtime/wordpress/wp-content/plugins` قرار دهید. دستور `node services.cjs wp` هر دو کارگاه محلی را آماده می‌کند.
- **انتشار در CMS سازگار**. برای پنلی که مسیرهای پشتیبانی‌شده در `publisher/publisher.js` را دارد، `SEO_STUDIO_CMS_ORIGIN` را روی مبدأ HTTPS سایت خود تنظیم کنید و استودیو را دوباره راه‌اندازی کنید. از بخش انتشار، پنجرهٔ اختصاصی پنل را باز کنید و در همان پنجره وارد شوید. پیش‌نویس و دستور انتشار را در پنل بازبینی کنید.
- **دادهٔ بازار**. فایل خروجی Keyword Planner را از بخش رشد وارد کنید. استفاده از سرویس تجاری DataForSEO به اعتبارنامهٔ جداگانه نیاز دارد.

## اجرای روزانه و تست

```powershell
.\Run-Daily.cmd https://example.com/ daily
npm.cmd test
```

گزارش‌های اجرا در `data`، تنظیمات و حساب‌ها در `private` و فایل‌های موقت در `.codex-work` همان پروژه می‌مانند. عبارت هدف را در بخش رشد ثبت کنید و فرمان روزانه را با نشانی سایت خود اجرا کنید. از همان پنل می‌توانید نتیجه را در کنار داده‌های واقعی Search Console ثبت کنید.
