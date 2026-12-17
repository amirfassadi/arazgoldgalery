'use client';

import {useEffect, useState} from 'react';
import {useParams} from 'next/navigation';
import Link from 'next/link';
import {
  fetchPublicPiecePrice,
  PublicPriceError,
  PublicPieceResponse,
} from '@/app/lib/publicPrice';

type ViewState = 'loading' | 'loaded' | 'error';

const reasonText: Record<string, string> = {
  PIECE_NOT_PRICEABLE: 'این قطعه فعلاً قیمت‌گذاری نشده است.',
  PIECE_INACTIVE: 'این قطعه فعلاً در دسترس نیست.',
  RATE_UNAVAILABLE: 'نرخ فروش برای این عیار در دسترس نیست.',
  RATE_MISMATCH: 'نرخ فروش با عیار قطعه همخوانی ندارد.',
  UNIT_MISMATCH: 'واحد نرخ فروش با محاسبه قیمت همخوانی ندارد.',
  PURITY_MISMATCH: 'عیار قطعه با نرخ فروش همخوانی ندارد.',
  RATE_EXPIRED: 'مهلت اعتبار نرخ به پایان رسیده است.',
  RATE_STALE: 'نرخ فروش کهنه است و نیاز به به‌روزرسانی دارد.',
  AMOUNT_BELOW_MINIMUM: 'مبلغ قطعه کمتر از حداقل مجاز است.',
  NOT_FOUND: 'قطعه یا کسب‌وکار یافت نشد.',
  BFF_UNAVAILABLE: 'ارتباط با سرویس قیمت برقرار نشد.',
};

function describeError(code: string): string {
  return reasonText[code] ?? 'خطای پیش‌بینی‌نشده‌ای رخ داد.';
}

function formatNumber(value: string): string {
  const num = Number(value);
  if (!Number.isFinite(num)) return value;
  return num.toLocaleString('fa-IR');
}

export default function PublicPiecePricePage() {
  const params = useParams<{businessId: string; code: string}>();
  const businessId = params?.businessId ?? '';
  const code = params?.code ?? '';

  const [view, setView] = useState<ViewState>('loading');
  const [data, setData] = useState<PublicPieceResponse | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!businessId || !code) return;
    let cancelled = false;
    setView('loading');
    setData(null);
    setError('');
    fetchPublicPiecePrice(businessId, code)
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setView('loaded');
      })
      .catch((failure: unknown) => {
        if (cancelled) return;
        const code =
          failure instanceof PublicPriceError ? failure.code : 'BFF_UNAVAILABLE';
        setError(code);
        setView('error');
      });
    return () => {
      cancelled = true;
    };
  }, [businessId, code]);

  return (
    <main className="site-shell">
      <a className="skip-link" href="#main-content">
        رفتن به محتوای اصلی
      </a>
      <header className="topbar">
        <Link href="/" className="brand" aria-label="آراز گلد گالری">
          <span className="brand-mark" aria-hidden="true">
            <span>آ</span>
          </span>
          <span className="brand-copy">
            <strong>آراز گلد گالری</strong>
            <small>ARAZ GOLD GALLERY</small>
          </span>
        </Link>
        <Link className="preview-link" href="/preview">
          پیش‌نمایش طراحی <span aria-hidden="true">↗</span>
        </Link>
      </header>

      <div id="main-content" className="auth-layout" tabIndex={-1}>
        <section className="form-panel" aria-label="قیمت عمومی قطعه" aria-busy={view === 'loading'}>
          <div className="section-kicker">
            <span className="kicker-dot" /> قیمت عمومی{' '}
            <span className="kicker-number">ARAZ-03</span>
          </div>

          {view === 'loading' && (
            <div className="loading-card" role="status">
              <span className="spinner" aria-hidden="true" />
              در حال دریافت قیمت قطعه…
            </div>
          )}

          {view === 'error' && (
            <div className="error-state">
              <span className="error-mark" aria-hidden="true">!</span>
              <div className="form-heading">
                <p className="overline">وضعیت سرویس</p>
                <h2>قیمت در دسترس نیست</h2>
                <p>{describeError(error)}</p>
              </div>
            </div>
          )}

          {view === 'loaded' && data && (
            <div className="account-view">
              <div className="form-heading">
                <p className="overline">قطعه منتشرشده</p>
                <h2>{data.piece.title}</h2>
                <p>کد قطعه: {data.piece.code}</p>
              </div>

              <div className="profile-card">
                <div>
                  <strong>{data.piece.karatLabel}</strong>
                  <span>عیار {data.piece.karatLabel}</span>
                </div>
                <span className="verified-pill">
                  <i /> وزن: {formatNumber(data.piece.weightGrams)} گرم
                </span>
              </div>

              {data.status === 'VALID' && data.price ? (
                <section className="business-unavailable" aria-labelledby="price-title">
                  <div className="business-card-head">
                    <span className="mini-gem" aria-hidden="true">◇</span>
                    <span className="label-chip">قیمت نهایی</span>
                  </div>
                  <h3 id="price-title">قیمت فروش</h3>
                  <p>
                    {formatNumber(data.price.amountIrr)} ریال ({formatNumber(data.price.amountToman)}{' '}
                    تومان)
                  </p>
                  <div className="business-note">
                    <span aria-hidden="true">↗</span> قیمت از سرور دریافت شد و هیچ محاسبه‌ای در مرورگر انجام نمی‌شود. اعتبار تا{' '}
                    {new Date(data.price.validUntil).toLocaleString('fa-IR')}.
                  </div>
                </section>
              ) : (
                <section className="business-unavailable" aria-labelledby="unavailable-title">
                  <div className="business-card-head">
                    <span className="mini-gem" aria-hidden="true">◇</span>
                    <span className="label-chip">ناموجود</span>
                  </div>
                  <h3 id="unavailable-title">قیمت در دسترس نیست</h3>
                  <p>{describeError(data.reason ?? 'BFF_UNAVAILABLE')}</p>
                </section>
              )}
            </div>
          )}
        </section>
      </div>

      <footer className="site-footer">
        <span>آراز گلد گالری</span>
        <span>قیمت عمومی قطعات منتشرشده</span>
      </footer>
    </main>
  );
}
