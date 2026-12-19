'use client';

import Link from 'next/link';
import {FormEvent, useCallback, useEffect, useRef, useState} from 'react';
import {BffError, forgetCsrf, login, logout, Person, readSession} from '@/app/lib/bff';

const bffEnabled = process.env.NEXT_PUBLIC_BFF_ACCOUNTS_ENABLED === 'true';

type ViewState = 'loading' | 'anonymous' | 'authenticated' | 'error';

const errorText: Record<string, string> = {
  UNAUTHORIZED: 'شماره موبایل یا رمز عبور درست نیست.',
  REAUTHENTICATION_REQUIRED: 'نشست معتبر پیدا نشد یا پایان یافته است؛ دوباره وارد شوید.',
  VALIDATION_FAILED: 'اطلاعات واردشده معتبر نیست. شماره موبایل را بررسی کنید.',
  CSRF_REJECTED: 'درخواست از سوی کنترل امنیتی رد شد. صفحه را تازه‌سازی کنید.',
  ORIGIN_REJECTED: 'مبدأ درخواست با تنظیمات امن سرویس مطابقت ندارد.',
  SESSION_ALREADY_ACTIVE: 'نشست فعالی برای این مرورگر وجود دارد. ابتدا وضعیت نشست را بررسی کنید.',
  RATE_LIMITED: 'تعداد درخواست‌ها بیش از حد مجاز است.',
  AUTHENTICATION_BUSY: 'ورود موقتاً شلوغ است. پس از زمان اعلام‌شده دوباره تلاش کنید.',
  BFF_BUSY: 'سرویس موقتاً مشغول است.',
  BFF_UNAVAILABLE: 'ارتباط با سرویس ورود برقرار نشد. اتصال خود را بررسی کنید.',
  REQUEST_TOO_LARGE: 'درخواست قابل‌پذیرش نیست.',
  UNSUPPORTED_MEDIA_TYPE: 'نوع درخواست پشتیبانی نمی‌شود.',
  INTERNAL_ERROR: 'سرویس نتوانست درخواست را پردازش کند.',
};

function describeError(error: unknown): string {
  const code = error instanceof BffError ? error.code : 'BFF_UNAVAILABLE';
  return errorText[code] ?? 'خطای پیش‌بینی‌نشده‌ای رخ داد. لطفاً دوباره تلاش کنید.';
}

function BrandMark() {
  return <span className="brand-mark" aria-hidden="true"><span>آ</span></span>;
}

export default function LoginPortal() {
  const [view, setView] = useState<ViewState>(bffEnabled ? 'loading' : 'anonymous');
  const [person, setPerson] = useState<Person | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [retryUntil, setRetryUntil] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [phoneInvalid, setPhoneInvalid] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const initialRead = useRef(true);
  const actionInFlight = useRef(false);
  const sessionReadInFlight = useRef(false);
  const lastFocusCheck = useRef(0);

  const checkSession = useCallback(async (isReturnVisit = false) => {
    if (!bffEnabled || actionInFlight.current || sessionReadInFlight.current) return;
    sessionReadInFlight.current = true;
    setView((previous) => previous === 'authenticated' ? previous : 'loading');
    try {
      const current = await readSession();
      setPerson(current);
      setView('authenticated');
      setError('');
      setNotice('');
    } catch (failure) {
      setPerson(null);
      if (failure instanceof BffError && failure.code === 'REAUTHENTICATION_REQUIRED') {
        setView('anonymous');
        if (isReturnVisit) setNotice('نشست قبلی دیگر معتبر نیست؛ برای ادامه وارد شوید.');
        setError('');
      } else {
        setView('error');
        setError(describeError(failure));
        if (failure instanceof BffError && failure.retryAfterSeconds > 0) {
          setRetryUntil(Date.now() + failure.retryAfterSeconds * 1000);
        }
      }
    } finally {
      initialRead.current = false;
      sessionReadInFlight.current = false;
    }
  }, []);

  useEffect(() => {
    if (!bffEnabled) return;
    lastFocusCheck.current = Date.now();
    void checkSession(false);
    const handleFocus = () => {
      const now = Date.now();
      if (now - lastFocusCheck.current < 750) return;
      lastFocusCheck.current = now;
      void checkSession(!initialRead.current);
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') handleFocus();
    };
    window.addEventListener('focus', handleFocus);
    window.addEventListener('pageshow', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('pageshow', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [checkSession]);

  useEffect(() => {
    const update = () => setSecondsLeft(Math.max(0, Math.ceil((retryUntil - Date.now()) / 1000)));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [retryUntil]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (actionInFlight.current || sessionReadInFlight.current || secondsLeft > 0 || !bffEnabled) return;
    actionInFlight.current = true;
    const form = event.currentTarget;
    const values = new FormData(form);
    const mobile = String(values.get('mobile') ?? '').trim();
    const password = String(values.get('password') ?? '');

    setBusy(true);
    setError('');
    setNotice('');
    setPhoneInvalid(false);
    try {
      const authenticatedPerson = await login(mobile, password);
      setPerson(authenticatedPerson);
      setView('authenticated');
      form.reset();
    } catch (failure) {
      form.reset();
      const code = failure instanceof BffError ? failure.code : '';
      setPhoneInvalid(code === 'UNAUTHORIZED' || code === 'VALIDATION_FAILED');
      setError(describeError(failure));
      const formErrors = ['UNAUTHORIZED', 'VALIDATION_FAILED', 'REAUTHENTICATION_REQUIRED', 'CSRF_REJECTED', 'ORIGIN_REJECTED', 'SESSION_ALREADY_ACTIVE'];
      setView(formErrors.includes(code) ? 'anonymous' : 'error');
      if (failure instanceof BffError && failure.retryAfterSeconds > 0) {
        setRetryUntil(Date.now() + failure.retryAfterSeconds * 1000);
      }
    } finally {
      actionInFlight.current = false;
      setBusy(false);
    }
  }

  async function signOut() {
    if (actionInFlight.current || sessionReadInFlight.current) return;
    actionInFlight.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await logout();
      forgetCsrf();
      setPerson(null);
      setView('anonymous');
      setNotice('از حساب کاربری خارج شدید.');
    } catch (failure) {
      setError(describeError(failure));
      if (failure instanceof BffError && failure.retryAfterSeconds > 0) {
        setRetryUntil(Date.now() + failure.retryAfterSeconds * 1000);
      }
    } finally {
      actionInFlight.current = false;
      setBusy(false);
    }
  }

  const displayContact = person?.mobile ?? person?.email;

  return (
    <main className="site-shell">
      <a className="skip-link" href="#main-content">رفتن به محتوای اصلی</a>
      <header className="topbar">
        <Link href="/" className="brand" aria-label="آراز گلد گالری، صفحه ورود">
          <BrandMark />
          <span className="brand-copy"><strong>آراز گلد گالری</strong><small>ARAZ GOLD GALLERY</small></span>
        </Link>
        <Link className="preview-link" href="/preview">پیش‌نمایش طراحی <span aria-hidden="true">↗</span></Link>
      </header>

      <div id="main-content" className="auth-layout" tabIndex={-1}>
        <section className="brand-panel" aria-labelledby="welcome-title">
          <div className="panel-topline"><span className="gold-rule" /><span>فضای اختصاصی اعضا</span></div>
          <h1 id="welcome-title">طلا، با نگاهی<br /><em>آرام و ماندگار.</em></h1>
          <p className="brand-intro">برای مشاهده فضای کسب‌وکار مجاز خود، وارد حساب کاربری شوید.</p>
          <div className="jewel-art" aria-hidden="true">
            <span className="jewel-orbit orbit-a" /><span className="jewel-orbit orbit-b" />
            <span className="jewel-stone"><span>آ</span></span>
            <span className="jewel-spark spark-a">✦</span><span className="jewel-spark spark-b">·</span>
            <span className="art-caption">A R A Z <i /> G O L D</span>
          </div>
          <div className="panel-foot"><span className="foot-index">01</span><span>درگاه ورود امن</span><span className="foot-line" /></div>
        </section>

        <section className="form-panel" aria-label="ورود به حساب کاربری" aria-busy={busy || view === 'loading'}>
          <div className="section-kicker"><span className="kicker-dot" /> حساب کاربری <span className="kicker-number">01 / 02</span></div>

          {!bffEnabled && (
            <div className="status-banner status-warning" role="status">
              <span className="status-icon" aria-hidden="true">i</span>
              <span><strong>نسخه اولیه آراز گلد آنلاین است</strong><small>ورود و خدمات حساب کاربری به‌زودی فعال می‌شوند. فعلاً می‌توانید پیش‌نمایش طراحی را ببینید.</small></span>
            </div>
          )}

          {view === 'loading' && <div className="loading-card" role="status"><span className="spinner" aria-hidden="true" />در حال بررسی نشست…</div>}

          {view === 'authenticated' && person ? (
            <div className="account-view">
              <div className="form-heading"><p className="overline">ورود تأیید شد</p><h2>خوش آمدید، {person.displayName}</h2><p>وضعیت نشست از پاسخ معتبر BFF دریافت شد.</p></div>
              <div className="profile-card">
                <span className="profile-initial" aria-hidden="true">{person.displayName.slice(0, 1)}</span>
                <div><strong>{person.displayName}</strong><span className="latin-contact" dir="ltr">{displayContact ?? '—'}</span></div>
                <span className="verified-pill"><i /> نشست فعال</span>
              </div>
              <section className="business-unavailable" aria-labelledby="business-title">
                <div className="business-card-head"><span className="mini-gem" aria-hidden="true">◇</span><span className="label-chip">اطلاعات واقعی</span></div>
                <h3 id="business-title">کسب‌وکار مجاز</h3>
                <p>در شاخه‌های مرجع بررسی‌شده، مسیر مرورگر BFF و قرارداد فهرست یا خواندن کسب‌وکار مجاز موجود نبود. برای حفظ مرز امنیتی، این صفحه هیچ API داخلی Business را از مرورگر صدا نمی‌زند.</p>
                <div className="business-note"><span aria-hidden="true">↗</span> نمایش پس از ارائه قرارداد BFF و پاسخ مجاز سمت سرور فعال می‌شود.</div>
              </section>
              <Link className="secondary-button" href="/owner">پنل ثبت قطعه و نرخ SELL</Link>
              <button className="secondary-button logout-button" type="button" onClick={() => void signOut()} disabled={busy}>{busy ? 'در حال خروج…' : 'خروج از حساب'}<span aria-hidden="true">↗</span></button>
            </div>
          ) : view === 'anonymous' ? (
            <>
              <div className="form-heading"><p className="overline">ورود به فضای کاربری</p><h2>{bffEnabled ? 'به حساب خود وارد شوید' : 'به آراز گلد خوش آمدید'}</h2><p>{bffEnabled ? 'برای ادامه، شماره موبایل و رمز عبور را وارد کنید.' : 'در حال آماده‌سازی خدمات هستیم؛ ورود به حساب هنوز فعال نیست.'}</p></div>
              {notice && <p className="notice notice-info" role="status">{notice}</p>}
              <form className="login-form" onSubmit={submit} ref={formRef}>
                <label className="field-label" htmlFor="mobile">شماره موبایل</label>
                <div className={`input-wrap ${phoneInvalid ? 'is-invalid' : ''}`}>
                  <span className="field-icon" aria-hidden="true">⌕</span>
                  <input id="mobile" name="mobile" type="tel" inputMode="tel" dir="ltr" autoComplete="tel" autoCapitalize="none" spellCheck={false} placeholder="۰۹۱۲ ۱۲۳ ۴۵۶۷" required minLength={7} maxLength={32} pattern="[+0-9۰-۹٠-٩ \(\)\-]+" aria-invalid={phoneInvalid} aria-describedby={error ? 'mobile-hint login-error' : 'mobile-hint'} disabled={!bffEnabled || busy} />
                </div>
                <p id="mobile-hint" className="field-hint">شماره‌ای را وارد کنید که برای حساب شما ثبت شده است.</p>
                <label className="field-label password-label" htmlFor="password">رمز عبور</label>
                <div className={`input-wrap password-wrap ${phoneInvalid ? 'is-invalid' : ''}`}>
                  <span className="field-icon lock-icon" aria-hidden="true">⌑</span>
                  <input id="password" name="password" type="password" dir="ltr" autoComplete="current-password" placeholder="رمز عبور خود را وارد کنید" required minLength={1} maxLength={128} aria-invalid={phoneInvalid} aria-describedby={error ? 'login-error' : undefined} disabled={!bffEnabled || busy} />
                </div>
                <button className="submit-button" type="submit" disabled={!bffEnabled || busy || secondsLeft > 0}>
                  <span>{!bffEnabled ? 'ورود — به‌زودی' : busy ? 'در حال بررسی…' : secondsLeft > 0 ? `تلاش دوباره پس از ${secondsLeft} ثانیه` : 'ورود به حساب'}</span><span className="button-arrow" aria-hidden="true">←</span>
                </button>
                <p className="secure-caption"><span aria-hidden="true">◇</span> {bffEnabled ? 'اطلاعات ورود فقط برای سرویس امن ارسال می‌شود.' : 'در این نسخه هیچ اطلاعات ورودی دریافت یا ارسال نمی‌شود.'}</p>
              </form>
            </>
          ) : view === 'error' ? (
            <div className="error-state">
              <span className="error-mark" aria-hidden="true">!</span>
              <div className="form-heading"><p className="overline">وضعیت سرویس</p><h2>فعلاً امکان اتصال نیست</h2><p>{error || 'ارتباط با سرویس برقرار نشد.'}</p></div>
              {secondsLeft > 0 && <p className="notice notice-warning" role="status">برای تلاش بعدی {secondsLeft} ثانیه صبر کنید.</p>}
              <button type="button" className="secondary-button retry-button" disabled={busy || secondsLeft > 0} onClick={() => void checkSession(true)}>بررسی دوباره</button>
            </div>
          ) : null}

          {error && view !== 'error' && <p id="login-error" className="notice notice-error" role="alert">{error}</p>}
          {secondsLeft > 0 && view === 'error' && <p className="visually-hidden" role="status">زمان انتظار باقی‌مانده: {secondsLeft} ثانیه</p>}
          <div className="form-bottom"><span>اطلاعات حساب شما محرمانه است.</span><span className="gold-mini-line" /></div>
        </section>
      </div>

      <footer className="site-footer"><span>آراز گلد گالری</span><span>{bffEnabled ? 'فضای اختصاصی اعضا' : 'نسخه اولیه · خدمات حساب کاربری به‌زودی'}</span></footer>
    </main>
  );
}
