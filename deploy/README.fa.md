# CI/CD آراز از نسخه محلی

مبنا طبق تصمیم کاربر نسخه محلی همین مخزن است؛ نسخه Next.js فعلی remote
با این نسخه ادغام یا جایگزین نشده است. انتشار کد به GitHub فقط پس از تأیید
کاربر انجام خواهد شد. تا آن زمان این workflow فقط فایل محلی است.

شناسه `araz`؛ مخزن موجود `amirfassadi/arazgoldgalery`؛ دامنه آینده
`arazgoldgallery.ir`. مسیر مقصد `/srv/araz`، کاربر مستقل `araz-deploy` بدون
sudo و پورت داخلی `127.0.0.1:4181` است. پورت باید پیش از اعمال بررسی شود.

workflow روی PR بررسی و بسته‌بندی می‌کند؛ push به `main` پس از فعال‌شدن
`PREVIEW_DEPLOY_ENABLED=true` در repository variables، همان artifact موفق را
به پیش‌نمایش می‌فرستد. تغییر شاخه انتشار باید هم در trigger و هم شرط deploy
و محدودیت environment انجام شود؛ شاخه فعلی remote عوض نشده است.

این بسته رابط استاتیک فعلی را منتشر می‌کند. کد public یا package.json
برای این آماده‌سازی ویرایش نشده‌اند. `deploy/package.mjs` بسته خروجی را در
پوشه جدید `deploy/output` می‌سازد؛ اگر از قبل وجود داشته باشد خطا می‌دهد تا
فایل‌های قدیمی منتشر نشوند. در CI checkout تمیز است.

Identity و Business و BFF جزو این بسته نیستند؛ `/bff/*` در Nginx داخلی 503
می‌دهد. فرم موجود ممکن است نبود سرویس را نشان دهد؛ ورود واقعی فعال نیست.
انتشار روی دامنه عمومی، بررسی اتصال HTTPS و استقرار بک‌اند مرحله بعد هستند.

## وضعیت gate پیش‌نمایش — 2026-12-05

این artifact فقط یک shell استاتیک با `bffEnabled=false` است؛ هیچ نشست،
حساب/دادهٔ آزمایشی یا قابلیت دعوت را اجرا نمی‌کند. ورودی Nginx فعلی فقط روی
loopback و HTTP گوش می‌دهد و برای بازبین‌ها احراز هویت وب/TLS ندارد. تونل SSH
مرز شبکه را محدود می‌کند، اما جای نشست Identity یا پذیرش قابلیت‌های واقعی نیست.
بنابراین این bundle برای «پیش‌نمایش محدود آراز با حساب آزمایشی» آماده نیست.

`SmartCoreIdentity` و Browser BFF فعلی در Production عمداً startup را رد
می‌کنند؛ Development inbox، fixture یا environment متفاوت این gate را دور
نمی‌زند. `PREVIEW_DEPLOY_ENABLED` را فعال نکنید و مسیر را به domain یا ingress
عمومی وصل نکنید تا نسخهٔ سازگار، release gate هویت، احراز هویت بازبین،
HTTPS/origin/CSRF و دیتابیس/حساب‌های آزمایشی سروری جداگانه تأیید شوند.
Artifact استاتیک فقط برای بازبینی آفلاین UI قابل build است و PASS آن به معنی
آمادگی استقرار یا پذیرش end-to-end نیست.

در GitHub این‌ها را پس از تأیید کد تنظیم کنید:

- Repository variables: `PREVIEW_DEPLOY_ENABLED=false` در آغاز، `VPS_HOST`
  و `VPS_PORT=22022`.
- Environment: `araz-preview` با شاخه مجاز `main`.
- Environment secrets: `VPS_SSH_KEY` (کلید اختصاصی کاربر `araz-deploy`)،
  `VPS_KNOWN_HOSTS` (رکورد معتبر `[HOST]:22022` با fingerprint تأییدشده).

کلید خصوصی در چت یا گیت قرار نمی‌گیرد. دستورهای آماده‌سازی VPS و نصب کلید
عمومی در بسته `SmartCorePlatform/deploy/vps/README.fa.md` است.

پیش‌نمایش پس از اولین انتشار با تونل زیر در دسترس است:

```sh
ssh -p 22022 -N -L 4181:127.0.0.1:4181 amir@VPS_HOST
```

آدرس محلی `http://127.0.0.1:4181` است. به‌روزرسانی‌ها checksum و بررسی پاسخ
Nginx دارند؛ در خطای بررسی، `current` به نسخه قبلی بازمی‌گردد. هیچ build،
npm install، restart دیتابیس یا reload Nginx در انتشار معمول انجام نمی‌شود.
