'use client';

import {AlertTriangle, ArrowRight, CheckCircle2, Info, XCircle} from 'lucide-react';
import type {PublicPieceResponse} from '@/app/lib/publicPrice';

interface Props {
  data: PublicPieceResponse;
  onBack: () => void;
}

function formatNumber(value: string): string {
  const number = Number(value);
  return Number.isFinite(number) ? number.toLocaleString('fa-IR') : value;
}

function formatServerDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? value : date.toLocaleString('fa-IR');
}

export default function GooglePublicPieceDetail({data, onBack}: Props) {
  const available = data.status === 'VALID' && data.price?.status === 'VALID';
  const image = '/google-assets/product_gold_necklace_1797329098168.jpg';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-20 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-ink-muted hover:text-ink transition-colors min-h-[40px]"
        >
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
          بازگشت به ویترین پیش‌نمایش
        </button>
        <span className="text-xs text-ink-subtle font-mono">{data.piece.code}</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-6 space-y-5 lg:sticky lg:top-24">
          <div className="aspect-[4/3] w-full rounded-2xl overflow-hidden border border-border bg-surface-muted">
            {/* The photograph is an adapted Google Studio asset; it is not inventory data. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image} alt={data.piece.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
          </div>
          <div className="border border-border bg-surface rounded-xl p-5 space-y-2.5">
            <h2 className="text-sm font-semibold text-ink">مشخصات قطعه</h2>
            <p className="text-sm text-ink-muted leading-relaxed">
              اطلاعات این صفحه مستقیماً از پاسخ عمومی سرور نمایش داده می‌شود. تصویر، شمایل طراحی Google است و معرف موجودی زنده نیست.
            </p>
            <div className="pt-2 border-t border-border/70 flex items-center gap-2 text-xs text-ink-subtle">
              <Info className="w-4 h-4 text-gold shrink-0" aria-hidden="true" />
              قیمت و اعتبار آن فقط از BFF دریافت می‌شود؛ هیچ محاسبه یا TTL مرورگری وجود ندارد.
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 bg-surface border border-border rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-2 border-b border-border pb-5">
            <div className="text-xs text-ink-subtle">قطعه منتشرشده · API عمومی</div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-ink">{data.piece.title}</h1>
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-ink">مشخصات وزن و عیار</h2>
            <dl className="grid grid-cols-2 gap-3 bg-surface-muted rounded-xl p-4 border border-border/80">
              <div>
                <dt className="text-xs text-ink-subtle">عیار</dt>
                <dd className="text-sm font-semibold text-ink mt-1">{data.piece.karatLabel}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-subtle">وزن</dt>
                <dd className="text-sm font-semibold text-ink tabular-nums mt-1">{formatNumber(data.piece.weightGrams)} گرم</dd>
              </div>
            </dl>
          </div>

          {available ? (
            <div
              role="status"
              className="border border-emerald-200 bg-emerald-50/70 rounded-xl px-4 py-3.5 flex items-start gap-3 text-emerald-950"
            >
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold">وضعیت نرخ: معتبر</p>
                <p className="text-xs">به‌روزرسانی سرور: {formatServerDate(data.price!.updatedAt)}</p>
                <p className="text-xs">اعتبار تا: {formatServerDate(data.price!.validUntil)}</p>
              </div>
            </div>
          ) : (
            <div
              role="alert"
              className="border border-amber-300 bg-amber-50 rounded-xl px-4 py-3.5 flex items-start gap-3 text-amber-950"
            >
              {data.status === 'UNAVAILABLE' ? (
                <XCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div>
                <p className="text-sm font-semibold">قیمت در دسترس نیست</p>
                <p className="text-xs leading-relaxed">{data.reason ?? 'وضعیت قیمت از سرویس اعلام نشده است.'}</p>
              </div>
            </div>
          )}

          {available ? (
            <section className="border border-border rounded-xl overflow-hidden" aria-labelledby="server-price">
              <div className="px-4 py-3 flex items-center justify-between gap-4 text-sm">
                <span className="text-ink-muted">واحد نرخ سرور</span>
                <span className="font-semibold text-ink tabular-nums">{data.price!.perUnit} / گرم</span>
              </div>
              <div className="px-4 py-4 bg-gold-soft/70 flex items-center justify-between gap-4">
                <div>
                  <h2 id="server-price" className="text-sm font-bold text-ink">قیمت نهایی سرور</h2>
                  <span className="text-xs text-ink-muted">مبلغ دقیق پاسخ BFF</span>
                </div>
                <span className="text-xl sm:text-2xl font-bold text-ink tabular-nums">
                  {formatNumber(data.price!.amountIrr)} <span className="text-sm">ریال</span>
                </span>
              </div>
              <div className="px-4 py-3 text-sm text-ink-muted">
                معادل {formatNumber(data.price!.amountToman)} تومان
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
