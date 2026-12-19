'use client';

import Link from 'next/link';
import {FormEvent, useState} from 'react';
import {OwnerBffError, ownerPost, readOwnerSession} from '@/app/lib/ownerBff';

type OperationState = 'idle' | 'checking' | 'ready' | 'working' | 'error';

export default function OwnerPage() {
  const [state, setState] = useState<OperationState>('idle');
  const [message, setMessage] = useState('');
  const [session, setSession] = useState<unknown>(null);
  const [pieceResult, setPieceResult] = useState<unknown>(null);
  const [piecePublicUrl, setPiecePublicUrl] = useState('');
  const [rateResult, setRateResult] = useState<unknown>(null);
  const [currentResult, setCurrentResult] = useState<unknown>(null);

  async function checkSession() {
    setState('checking');
    setMessage('');
    try {
      setSession(await readOwnerSession());
      setState('ready');
    } catch (error) {
      setSession(null);
      setMessage(error instanceof OwnerBffError ? `${error.code} (${error.status})` : 'BFF_UNAVAILABLE');
      setState('error');
    }
  }

  async function ensureCatalogItem(
    businessId: string,
    itemCode: string,
    karatLabel: string,
    finenessPerThousand: string,
  ) {
    try {
      await ownerPost('/bff/business/catalog-items/create', {
        businessId,
        item: {
          itemType: 'GOLD',
          code: itemCode,
          unit: 'g',
          quantityStep: '0.001',
          karatLabel,
          finenessPerThousand,
        },
      }, true);
    } catch (error) {
      // The BFF has no catalog-items/read-by-code route. An ITEM_CODE_CONFLICT
      // is its confirmation that this business already has the requested code.
      if (!(error instanceof OwnerBffError) || error.code !== 'ITEM_CODE_CONFLICT') {
        throw error;
      }
    }
  }

  async function registerPiece(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const businessId = String(values.get('businessId') ?? '').trim();
    const pieceCode = String(values.get('pieceCode') ?? '').trim();
    const itemCode = String(values.get('itemCode') ?? '').trim();
    const quantity = String(values.get('quantity') ?? '').trim();
    const amountIrr = String(values.get('amountIrr') ?? '').trim();

    const quantityNumber = Number(quantity);
    if (
      !businessId
      || !pieceCode
      || !itemCode
      || !quantity
      || !Number.isFinite(quantityNumber)
      || quantityNumber <= 0
      || !/^[1-9][0-9]*$/.test(amountIrr)
    ) {
      setMessage('INVALID_PURCHASE_REFERENCE_INPUT');
      setState('error');
      return;
    }

    setState('working');
    setMessage('');
    setPieceResult(null);
    setPiecePublicUrl('');
    try {
      await ensureCatalogItem(
        businessId,
        itemCode,
        String(values.get('karatLabel') ?? '').trim(),
        String(values.get('finenessPerThousand') ?? '').trim(),
      );
      const result = await ownerPost('/bff/business/purchase-references/create', {
        businessId,
        referenceType: 'UNIQUE_PIECE',
        code: pieceCode,
        itemCode,
        quantity,
        customerPublished: true,
        purchaseBasis: {
          type: 'TOTAL_AMOUNT',
          amountIrr,
          currency: 'IRR',
        },
      }, true);
      setPieceResult(result);
      setPiecePublicUrl(`/pieces/${encodeURIComponent(businessId)}/${encodeURIComponent(pieceCode)}`);
      setState('ready');
    } catch (error) {
      setMessage(error instanceof OwnerBffError ? `${error.code} (${error.status})` : 'BFF_UNAVAILABLE');
      setState('error');
    }
  }

  async function readCurrentRate(businessId: string, itemCode: string) {
    setState('working');
    setMessage('');
    try {
      setCurrentResult(await ownerPost('/bff/business/manual-rates/current', {
        businessId,
        itemCode,
        side: 'SELL',
      }));
      setState('ready');
    } catch (error) {
      setMessage(error instanceof OwnerBffError ? `${error.code} (${error.status})` : 'BFF_UNAVAILABLE');
      setState('error');
    }
  }

  async function publishRate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const businessId = String(values.get('businessId') ?? '').trim();
    const itemCode = String(values.get('itemCode') ?? '').trim();
    const amountIrr = String(values.get('amountIrr') ?? '').trim();
    const validUntil = String(values.get('validUntil') ?? '').trim();
    setState('working');
    setMessage('');
    setRateResult(null);
    try {
      const preview = await ownerPost('/bff/business/manual-rates/preview', {
        businessId,
        itemCode,
        side: 'SELL',
        amountIrr,
        validUntil,
      });
      const published = await ownerPost('/bff/business/manual-rates/publish', {
        businessId,
        itemCode,
        side: 'SELL',
        amountIrr,
        validUntil,
      }, true);
      setRateResult({preview, published});
      setState('ready');
      await readCurrentRate(businessId, itemCode);
    } catch (error) {
      setMessage(error instanceof OwnerBffError ? `${error.code} (${error.status})` : 'BFF_UNAVAILABLE');
      setState('error');
    }
  }

  return (
    <main className="min-h-screen bg-canvas text-ink px-4 py-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <header className="flex items-center justify-between border-b border-border pb-5">
          <div>
            <p className="text-xs text-ink-muted">پنل مدیریت گالری آراز</p>
            <h1 className="text-2xl font-bold">ثبت قطعه و نرخ SELL</h1>
          </div>
          <Link className="underline text-sm" href="/">بازگشت به ورود</Link>
        </header>

        <section className="border border-border rounded-xl p-5 bg-surface space-y-3">
          <h2 className="font-semibold">نشست مالک</h2>
          <button type="button" className="submit-button" onClick={() => void checkSession()} disabled={state === 'checking'}>
            بررسی نشست و مجوزهای سرویس
          </button>
          {session !== null && <pre className="text-xs overflow-auto" dir="ltr">{JSON.stringify(session, null, 2)}</pre>}
          {message && <p role="alert" className="text-sm text-red-700">{message}</p>}
        </section>

        <form onSubmit={registerPiece} className="border border-border rounded-xl p-5 bg-surface grid gap-4">
          <h2 className="font-semibold">1. ثبت قطعه یکتا و انتشار برای مشتریان</h2>
          <label>شناسه کسب‌وکار<input name="businessId" required className="block border p-2 w-full" dir="ltr" /></label>
          <label>کد قطعه یکتا<input name="pieceCode" required className="block border p-2 w-full" dir="ltr" /></label>
          <label>کد آیتم موجود (مثلاً gold-18)<input name="itemCode" defaultValue="gold-18" required className="block border p-2 w-full" dir="ltr" /></label>
          <label>وزن (گرم)<input name="quantity" required className="block border p-2 w-full" dir="ltr" /></label>
          <label>مبلغ کل IRR<input name="amountIrr" required pattern="[1-9][0-9]*" inputMode="numeric" className="block border p-2 w-full" dir="ltr" /></label>
          <label>عیار<input name="karatLabel" defaultValue="18" required className="block border p-2 w-full" /></label>
          <label>خلوص در هزار<input name="finenessPerThousand" defaultValue="750" required className="block border p-2 w-full" /></label>
          <button type="submit" className="submit-button" disabled={state === 'working'}>ثبت قطعه یکتا</button>
          {pieceResult !== null && (
            <div className="space-y-2">
              <pre className="text-xs overflow-auto" dir="ltr">{JSON.stringify(pieceResult, null, 2)}</pre>
              {piecePublicUrl && (
                <Link className="underline" href={piecePublicUrl} dir="ltr">{piecePublicUrl}</Link>
              )}
            </div>
          )}
        </form>

        <form onSubmit={publishRate} className="border border-border rounded-xl p-5 bg-surface grid gap-4">
          <h2 className="font-semibold">2. انتشار نرخ SELL</h2>
          <label>شناسه کسب‌وکار<input name="businessId" required className="block border p-2 w-full" dir="ltr" /></label>
          <label>کد آیتم<input name="itemCode" defaultValue="gold-18" required className="block border p-2 w-full" dir="ltr" /></label>
          <label>مبلغ IRR<input name="amountIrr" required pattern="[0-9]+" inputMode="numeric" className="block border p-2 w-full" dir="ltr" /></label>
          <label>اعتبار تا (ISO 8601، از زمان سرور)<input name="validUntil" required pattern=".+(Z|[+\-][0-9]{2}:[0-9]{2})" placeholder="2026-12-18T10:04:47Z" className="block border p-2 w-full" dir="ltr" /></label>
          <button type="submit" className="submit-button" disabled={state === 'working'}>پیش‌نمایش و انتشار SELL</button>
          {rateResult !== null && <pre className="text-xs overflow-auto" dir="ltr">{JSON.stringify(rateResult, null, 2)}</pre>}
          {currentResult !== null && <pre className="text-xs overflow-auto" dir="ltr">{JSON.stringify(currentResult, null, 2)}</pre>}
        </form>
      </div>
    </main>
  );
}
