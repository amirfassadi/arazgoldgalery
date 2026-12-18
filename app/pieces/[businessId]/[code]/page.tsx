'use client';

import {useEffect, useState} from 'react';
import {useParams, useRouter} from 'next/navigation';
import GoogleTopBar from '@/app/components/GoogleTopBar';
import GooglePublicPieceDetail from '@/app/components/GooglePublicPieceDetail';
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

export default function PublicPiecePricePage() {
  const params = useParams<{businessId: string; code: string}>();
  const router = useRouter();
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
        setError(failure instanceof PublicPriceError ? failure.code : 'BFF_UNAVAILABLE');
        setView('error');
      });
    return () => {
      cancelled = true;
    };
  }, [businessId, code]);

  return (
    <main className="min-h-screen bg-canvas text-ink">
      <a className="skip-link" href="#main-content">رفتن به محتوای اصلی</a>
      <GoogleTopBar
        onNavigateStorefront={() => router.push(`/pieces/${businessId}/${code}`)}
        onNavigatePreview={() => router.push('/preview')}
        onPrimaryAction={() => router.push('/preview')}
      />
      <div id="main-content" tabIndex={-1}>
        {view === 'loading' && (
          <div className="max-w-7xl mx-auto px-4 py-24 flex flex-col items-center gap-4" role="status" aria-live="polite">
            <span className="spinner" aria-hidden="true" />
            در حال دریافت اطلاعات قطعه و قیمت سرور…
          </div>
        )}
        {view === 'error' && (
          <div className="max-w-3xl mx-auto px-4 py-16" role="alert">
            <div className="border border-red-300 bg-red-50 rounded-xl p-6 text-red-950">
              <h1 className="text-xl font-bold">قیمت در دسترس نیست</h1>
              <p className="text-sm mt-2">{reasonText[error] ?? 'خطای پیش‌بینی‌نشده‌ای رخ داد.'}</p>
            </div>
          </div>
        )}
        {view === 'loaded' && data && (
          <GooglePublicPieceDetail data={data} onBack={() => router.push('/preview')} />
        )}
      </div>
    </main>
  );
}
