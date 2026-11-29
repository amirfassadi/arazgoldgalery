import Link from 'next/link';

export const metadata = {
  title: 'پیش‌نمایش طراحی | آراز گلد گالری',
  robots: {index: false, follow: false},
};

export default function PreviewPage() {
  return (
    <main className="preview-page">
      <div className="preview-ribbon" role="note"><span>پیش‌نمایش طراحی</span><strong>داده نمونه — واقعی نیست</strong></div>
      <header className="preview-header">
        <Link href="/" className="brand" aria-label="بازگشت به صفحه ورود">
          <span className="brand-mark" aria-hidden="true"><span>آ</span></span>
          <span className="brand-copy"><strong>آراز گلد گالری</strong><small>ARAZ GOLD GALLERY</small></span>
        </Link>
        <Link className="preview-back" href="/">بازگشت به ورود <span aria-hidden="true">←</span></Link>
      </header>
      <section className="preview-intro">
        <p className="overline">فضای اختصاصی اعضا · نسخه طراحی</p>
        <h1>نمایی از مسیر ورود<br /><em>تا کسب‌وکار مجاز</em></h1>
        <p>این صفحه فقط برای بازبینی چیدمان است؛ هیچ درخواست احراز هویت یا API نمی‌فرستد.</p>
      </section>
      <div className="preview-grid">
        <section className="preview-card login-preview" aria-labelledby="preview-login-title">
          <div className="preview-card-head"><span className="preview-number">01</span><span className="label-chip sample-chip">نمونه</span></div>
          <h2 id="preview-login-title">ورود به حساب</h2>
          <p className="preview-muted">این فرم نمونه صرفاً نمایشی و غیرفعال است.</p>
          <label className="field-label" htmlFor="sample-mobile">شماره موبایل</label>
          <div className="input-wrap"><span className="field-icon" aria-hidden="true">⌕</span><input id="sample-mobile" value="۰۹۱۲ ۱۲۳ ۴۵۶۷" readOnly dir="ltr" /></div>
          <label className="field-label password-label" htmlFor="sample-password">رمز عبور</label>
          <div className="input-wrap password-wrap"><span className="field-icon lock-icon" aria-hidden="true">⌑</span><input id="sample-password" value="••••••••••" readOnly dir="ltr" /></div>
          <button className="submit-button" type="button" disabled><span>ورود به حساب</span><span aria-hidden="true">←</span></button>
          <p className="sample-caption">داده نمونه · ورود واقعی انجام نشده است</p>
        </section>
        <section className="preview-card business-preview" aria-labelledby="preview-business-title">
          <div className="preview-card-head"><span className="preview-number">02</span><span className="label-chip sample-chip">داده نمونه</span></div>
          <div className="preview-business-mark" aria-hidden="true">◇</div>
          <p className="overline">کسب‌وکار مجاز · نمونه</p>
          <h2 id="preview-business-title">گالری نمونه آراز</h2>
          <p className="preview-muted">این نام و تمام فیلدهای زیر ساختگی‌اند و از API دریافت نشده‌اند.</p>
          <dl className="sample-details">
            <div><dt>نام نمایشی</dt><dd>گالری نمونه آراز</dd></div>
            <div><dt>وضعیت نمایشی</dt><dd><span className="sample-status">نمونه</span></dd></div>
            <div><dt>شناسه نمایشی</dt><dd dir="ltr">DEMO-000</dd></div>
          </dl>
          <p className="business-note"><span aria-hidden="true">i</span> این کارت در مسیر اجرایی استفاده نمی‌شود؛ نمایش واقعی منتظر قرارداد BFF و مجوز سرور است.</p>
        </section>
        <section className="preview-card state-preview" aria-labelledby="preview-states-title">
          <div className="preview-card-head"><span className="preview-number">03</span><span className="label-chip sample-chip">حالت‌های رابط</span></div>
          <h2 id="preview-states-title">حالت‌های مورد انتظار</h2>
          <ul className="sample-state-list">
            <li><span className="state-icon state-loading" aria-hidden="true">◌</span><span><strong>در حال بارگذاری</strong><small>بررسی نشست از BFF</small></span><em>نمونه</em></li>
            <li><span className="state-icon state-error" aria-hidden="true">!</span><span><strong>قطع سرویس</strong><small>امکان برقراری ارتباط نیست</small></span><em>نمونه</em></li>
            <li><span className="state-icon state-denied" aria-hidden="true">×</span><span><strong>دسترسی نامجاز</strong><small>پاسخ 403 از سرور مجاز نیست</small></span><em>نمونه</em></li>
          </ul>
          <p className="sample-caption">حالت‌های بالا تصویر طراحی‌اند؛ پاسخ واقعی سرور نیستند.</p>
        </section>
      </div>
      <footer className="preview-footer"><span>آراز گلد گالری</span><span>پیش‌نمایش مستقل · داده نمونه</span></footer>
    </main>
  );
}
