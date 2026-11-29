# وضعیت اتصال و قراردادها

## شاخه‌های بررسی‌شده

- `amirfassadi/SmartCorePlatform@codex/unified-console` — commit `ced09c3bf78d35cb259c2f74ef4243b673f366ac`.
- `amirfassadi/SmartCoreIdentity@codex/unified-identity-ui` — commit `619c7583f94597a5f662704c981ec5d7ebf69816`.
- `amirfassadi/SmartCoreBusiness@codex/business-domain-validation` — commit `193353848bcd427195bb71529f0cd8b0ce1a3493`.
- مخزن مقصد `amirfassadi/arazgoldgalery` در زمان بازرسی خالی بود (`size: 0`، بدون شاخه پیش‌فرض ثبت‌شده). هیچ `AGENTS.md` در سه مخزن مرجع پیدا نشد.

## منابع موجود و مفقود

- README هر سه مخزن خوانده شد.
- در شاخه Platform مسیرهای `docs/mvp/araz-v1/` و `contracts/araz-v1/` وجود ندارند؛ هیچ مسیر دیگری با نام Araz هم پیدا نشد.
- `SmartCoreBusiness/docs/IDENTITY_BUSINESS_ACCESS.md` در شاخه Business موجود نیست.
- شاخه Identity شامل `contracts/bff-browser.openapi.yaml` و اسناد `docs/implementation/BFF_BROWSER_*.md` است، همچنین نمونه کلاینت/UI در `web/identity`.
- قرارداد OpenAPI فعلی دارای `x-status: Draft` و `x-runtime-implemented: false` است. اسناد `BFF_BROWSER_ACCOUNTS.md` و `BFF_BROWSER_RECOVERY.md` پیاده‌سازی خصوصی Development/Testing با opt-in را گزارش می‌کنند، اما Production startup و انتشار عمومی را مجاز نمی‌دانند. این تفاوت وضعیت باید پیش از اتصال واقعی به‌وسیله مالکان قرارداد/Backend روشن شود.

## APIهای مرورگر مصرف‌شده در کد

| روش | مسیر | درخواست/پاسخ مصرف‌شده | وضعیت |
| --- | --- | --- | --- |
| GET | `/bff/csrf` | `requestToken` در حافظه ماژول | مطابق قرارداد B1؛ قابل آزمون واقعی نیست تا محیط فراهم شود |
| POST | `/bff/login` | `{ mobile, password }` سپس پاسخ امن `person` | مطابق DTO OpenAPI؛ فقط same-origin و opt-in |
| POST | `/bff/me` | `{}` سپس پاسخ امن `person` یا 401 | مطابق OpenAPI؛ 401 به وضعیت ورود تبدیل می‌شود |
| POST | `/bff/logout` | `{}`؛ 204 و 401 پایانه‌ای در UX خروج موفق | مطابق OpenAPI |

در هر POST، توکن CSRF در `X-CSRF-Token` فرستاده و کوکی‌ها فقط از مرورگر با `credentials: same-origin` ارسال می‌شوند. هیچ مسیر Identity داخلی یا SmartCoreBusiness از مرورگر فراخوانی نمی‌شود. هیچ credential/token در LocalStorage، SessionStorage یا URL قرار نمی‌گیرد.

کدهای 403 قرارداد B1 فقط `CSRF_REJECTED` و `ORIGIN_REJECTED` هستند؛ این‌ها ردشدن درخواست امنیتی‌اند، نه نتیجه مجوز عضویت Business. به دلیل نبود endpoint و قرارداد Business، رابط اجرایی وضعیت «دسترسی کسب‌وکار نامجاز» را از پاسخ ساختگی یا کد حدس‌زده تولید نمی‌کند. نمونه‌ی این حالت فقط در کارت «حالت‌های رابط» مسیر `/preview` و با برچسب نمونه آمده است.

## اتصال و preview

- ریشه `/` مسیر اجرایی است. Feature flag با مقدار `false` پیش‌فرض اجازه ارسال login/session را نمی‌دهد. فعال‌سازی اتصال صرفاً با تنظیم build-time `NEXT_PUBLIC_BFF_ACCOUNTS_ENABLED=true` و وجود BFF هم‌مبدأ ممکن است؛ تغییر آن نیازمند build/deploy مجدد است و این پرچم اثبات آمادگی Backend یا محیط تولید نیست.
- `/preview` داده‌ای کاملاً نمونه دارد، عنوان و نشان «داده نمونه» روی تمام صفحه دارد و به BFF درخواست نمی‌دهد.
- صفحه اجرایی پس از ورود معتبر، پاسخ امن شخص را نشان می‌دهد و برای اطلاعات کسب‌وکار صریحاً اعلام می‌کند endpoint/قرارداد BFF موجود نیست؛ هیچ خطای API به موفقیت نمونه تبدیل نمی‌شود.

## موارد نیازمند تیم Backend/معماری

1. فایل‌های دقیق `SmartCorePlatform/docs/mvp/araz-v1/` و `SmartCorePlatform/contracts/araz-v1/` در شاخه مرجع یا یک شاخه/commit قابل‌دسترسی ارائه شوند.
2. `SmartCoreBusiness/docs/IDENTITY_BUSINESS_ACCESS.md` در شاخه مرجع یا یک commit قابل‌دسترسی ارائه شود.
3. مسیرهای مرورگر BFF برای فهرست کسب‌وکارهای مجاز و خواندن جزئیات انتخابی، DTOهای safe، locale/ترجمه، کدهای خطا و پاسخ‌های 401/403/404 مستند شوند. در صورت نیاز به انتخاب، contract باید قاعده مجوز سمت سرور را تعریف کند.
4. وضعیت رسمی OpenAPI با پیاده‌سازی خصوصی BFF هم‌راستا شود؛ تأیید کنید قرارداد Draft و flag اجرایی false در branch فعلی مانع اتصال در محیط هدف است یا خیر.
5. origin HTTPS محیط تست/Stage و دستورالعمل امن راه‌اندازی همراه با حساب آزمایشی مجاز ارائه شود؛ بدون secret در فرانت‌اند. سیاست cookie/CSRF/Origin و مسیر fallback SPA برای `/bff` نیز باید در استقرار حفظ شود.

تا رفع این موارد، تنها build/UI و درخواست‌های شبیه‌سازی‌شده در آزمون خودکار قابل ارزیابی‌اند؛ آزمون HTTP با BFF/Identity واقعی در این تحویل انجام نشده است.

## وضعیت تحویل GitHub

- شاخه مستقل `feat/araz-auth-business-shell` با commit `333266f62c21f50eaae8623545c9e88e429216f0` به مخزن مقصد push شد.
- ساخت Draft Pull Request به `main` با GitHub CLI تلاش شد؛ GitHub به‌علت نبود ref شاخه‌ای `main` آن را رد کرد (`Base ref must be a branch`, `Base sha can't be blank`).
- برای حفظ محدوده‌ی مجاز، شاخه `main` ایجاد یا تغییر داده نشد؛ PR، ادغام و انتشار عمومی انجام نشده‌اند. برای ادامه‌ی review، مالک مخزن باید base/default branch را ایجاد کند یا شاخه‌ی پایه‌ی موجود و مجاز را مشخص کند.
