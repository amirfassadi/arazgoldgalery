export type PublicPiece = {
  code: string;
  title: string;
  weightGrams: string;
  karatLabel: string;
  purityPpm: number;
};

export type PublicPrice = {
  amountIrr: string;
  amountToman: string;
  currency: 'IRR';
  perUnit: 'g';
  status: 'VALID';
  reason: string | null;
  updatedAt: string;
  validUntil: string;
};

export type PublicPieceResponse = {
  piece: PublicPiece;
  price: PublicPrice | null;
  status: 'VALID' | 'UNAVAILABLE';
  reason: string | null;
};

export class PublicPriceError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = 'PublicPriceError';
  }
}

export async function fetchPublicPiecePrice(
  businessId: string,
  code: string,
): Promise<PublicPieceResponse> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);
  let response: Response;
  try {
    response = await fetch(
      `/bff/public/pieces/${encodeURIComponent(businessId)}/${encodeURIComponent(code)}`,
      {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
        signal: controller.signal,
      },
    );
  } catch {
    clearTimeout(timeout);
    throw new PublicPriceError('BFF_UNAVAILABLE');
  }

  if (!response.ok) {
    const body: unknown = await response.json().catch(() => undefined);
    clearTimeout(timeout);
    const code =
      body && typeof body === 'object' && 'error' in body
        ? (body as {error?: {code?: unknown}}).error?.code
        : undefined;
    throw new PublicPriceError(typeof code === 'string' ? code : 'NOT_FOUND');
  }

  const data: unknown = await response.json().catch(() => undefined);
  clearTimeout(timeout);
  if (!isRuntimePublicPieceResponse(data)) {
    throw new PublicPriceError('BFF_UNAVAILABLE');
  }
  return data;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isRuntimePublicPieceResponse(value: unknown): value is PublicPieceResponse {
  if (!isObject(value) || !isObject(value.piece) || (value.status !== 'VALID' && value.status !== 'UNAVAILABLE')) {
    return false;
  }
  const piece = value.piece;
  if (
    typeof piece.code !== 'string' ||
    typeof piece.title !== 'string' ||
    typeof piece.weightGrams !== 'string' ||
    typeof piece.karatLabel !== 'string' ||
    typeof piece.purityPpm !== 'number'
  ) {
    return false;
  }
  if (value.status === 'UNAVAILABLE') {
    return value.reason === null || typeof value.reason === 'string';
  }
  if (!isObject(value.price)) return false;
  const price = value.price;
  return (
    typeof price.amountIrr === 'string' &&
    typeof price.amountToman === 'string' &&
    price.currency === 'IRR' &&
    price.perUnit === 'g' &&
    price.status === 'VALID' &&
    (price.reason === null || typeof price.reason === 'string') &&
    typeof price.updatedAt === 'string' &&
    typeof price.validUntil === 'string'
  );
}
