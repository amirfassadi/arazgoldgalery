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
  let response: Response;
  try {
    response = await fetch(
      `/bff/public/pieces/${encodeURIComponent(businessId)}/${encodeURIComponent(code)}`,
      {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
      },
    );
  } catch {
    throw new PublicPriceError('BFF_UNAVAILABLE');
  }

  if (!response.ok) {
    const body: unknown = await response.json().catch(() => undefined);
    const code =
      body && typeof body === 'object' && 'error' in body
        ? (body as {error?: {code?: unknown}}).error?.code
        : undefined;
    throw new PublicPriceError(typeof code === 'string' ? code : 'NOT_FOUND');
  }

  const data: unknown = await response.json().catch(() => undefined);
  if (
    !data ||
    typeof data !== 'object' ||
    !('piece' in data) ||
    !('status' in data)
  ) {
    throw new PublicPriceError('BFF_UNAVAILABLE');
  }
  return data as PublicPieceResponse;
}
