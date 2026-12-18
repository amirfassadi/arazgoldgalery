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
  const [rateResult, setRateResult] = useState<unknown>(null);
  const [currentResult, setCurrentResult] = useState<unknown>(null);

  function asObject(value: unknown): Record<string, unknown> | null {
    return typeof value === 'object' && value !== null ? value as Record<string, unknown> : null;
  }

  function createdItemId(result: unknown): string | null {
    const root = asObject(result);
    const item = root ? asObject(root.item) : null;
    const id = item?.id ?? item?.itemId;
    return typeof id === 'string' ? id : null;
  }

  async function checkSession() {
    setState('checking');
    setMessage('');
    try {
      const result = await readOwnerSession();
      setSession(result);
      setState('ready');
    } catch (error) {
      setSession(null);
      setMessage(error instanceof OwnerBffError ? `${error.code} (${error.status})` : 'BFF_UNAVAILABLE');
      setState('error');
    }
  }

  async function createPiece(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const businessId = String(values.get('businessId') ?? '').trim();
    const code = String(values.get('code') ?? '').trim();
    setState('working');
    setMessage('');
    setPieceResult(null);
    try {
      const result = await ownerPost('/bff/business/catalog-items/create', {
        businessId,
        item: {
          itemType: 'GOLD',
          code,
          unit: 'g',
          quantityStep: '0.001',
          karatLabel: String(values.get('karatLabel') ?? ''),
          finenessPerThousand: String(values.get('finenessPerThousand') ?? ''),
        },
      }, true);
      setPieceResult(result);
      setState('ready');
    } catch (error) {
      setMessage(error instanceof OwnerBffError ? `${error.code} (${error.status})` : 'BFF_UNAVAILABLE');
      setState('error');
    }
  }

  async function readPiece() {
    const piece = asObject(pieceResult);
    const item = piece ? asObject(piece.item) : null;
    const businessId = typeof item?.businessId === 'string' ? item.businessId : null;
    const itemId = createdItemId(pieceResult);
    if (!businessId || !itemId) {
      setMessage('CREATED_PIECE_REFERENCE_UNAVAILABLE');
      setState('error');
      return;
    }
    setState('working');
    setMessage('');
    try {
      setPieceResult(await ownerPost('/bff/business/catalog-items/read', {businessId, itemId}));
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
    setState('working');
    setMessage('');
    setRateResult(null);
    try {
      const preview = await ownerPost('/bff/business/manual-rates/preview', {
        businessId: String(values.get('businessId') ?? '').trim(),
        itemCode: String(values.get('code') ?? '').trim(),
        side: 'SELL',
        amountIrr: String(values.get('amountIrr') ?? '').trim(),
        validUntil: String(values.get('validUntil') ?? '').trim(),
      });
      const published = await ownerPost('/bff/business/manual-rates/publish', {
        businessId: String(values.get('businessId') ?? '').trim(),
        itemCode: String(values.get('code') ?? '').trim(),
        side: 'SELL',
        amountIrr: String(values.get('amountIrr') ?? '').trim(),
        validUntil: String(values.get('validUntil') ?? '').trim(),
      }, true);
      setRateResult({preview, published});
      setState('ready');
      await readCurrentRate(
        String(values.get('businessId') ?? '').trim(),
        String(values.get('code') ?? '').trim(),
      );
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

        <form onSubmit={createPiece} className="border border-border rounded-xl p-5 bg-surface grid gap-4">
          <h2 className="font-semibold">1. ثبت قطعه طلا</h2>
          <label>شناسه کسب‌وکار<input name="businessId" required className="block border p-2 w-full" dir="ltr" /></label>
          <label>کد قطعه<input name="code" required className="block border p-2 w-full" dir="ltr" /></label>
          <label>عیار<input name="karatLabel" defaultValue="18" required className="block border p-2 w-full" /></label>
          <label>خلوص در هزار<input name="finenessPerThousand" defaultValue="750" required className="block border p-2 w-full" /></label>
          <button type="submit" className="submit-button" disabled={state === 'working'}>ثبت قطعه در سرویس</button>
          <button type="button" className="secondary-button" onClick={() => void readPiece()} disabled={pieceResult === null || state === 'working'}>
            خواندن قطعه تأییدشده از سرویس
          </button>
          {pieceResult !== null && <pre className="text-xs overflow-auto" dir="ltr">{JSON.stringify(pieceResult, null, 2)}</pre>}
        </form>

        <form onSubmit={publishRate} className="border border-border rounded-xl p-5 bg-surface grid gap-4">
          <h2 className="font-semibold">2. انتشار نرخ SELL</h2>
          <label>شناسه کسب‌وکار<input name="businessId" required className="block border p-2 w-full" dir="ltr" /></label>
          <label>کد قطعه<input name="code" required className="block border p-2 w-full" dir="ltr" /></label>
          <label>مبلغ IRR<input name="amountIrr" required pattern="[0-9]+" inputMode="numeric" className="block border p-2 w-full" dir="ltr" /></label>
          <label>اعتبار تا (ISO 8601، از زمان سرور)<input name="validUntil" required pattern=".+(Z|[+-][0-9]{2}:[0-9]{2})" placeholder="2026-12-18T10:04:47Z" className="block border p-2 w-full" dir="ltr" /></label>
          <button type="submit" className="submit-button" disabled={state === 'working'}>پیش‌نمایش و انتشار SELL</button>
          {rateResult !== null && <pre className="text-xs overflow-auto" dir="ltr">{JSON.stringify(rateResult, null, 2)}</pre>}
          {currentResult !== null && <pre className="text-xs overflow-auto" dir="ltr">{JSON.stringify(currentResult, null, 2)}</pre>}
        </form>

        {state === 'ready' && pieceResult !== null && rateResult !== null && (
          <section className="border border-green-300 rounded-xl p-5 bg-green-50">
            <p>برای خواندن نتیجه عمومی به URL قطعه نیاز دارید؛ مقدار و زمان فقط از پاسخ سرور نمایش داده می‌شود.</p>
          </section>
        )}
      </div>
    </main>
  );
}
