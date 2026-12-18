export class OwnerBffError extends Error {
  constructor(readonly code: string, readonly status: number) {
    super(code);
    this.name = 'OwnerBffError';
  }
}

let csrfToken: string | undefined;

export function forgetOwnerCsrf() {
  csrfToken = undefined;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

async function readError(response: Response): Promise<OwnerBffError> {
  const body: unknown = await response.json().catch(() => undefined);
  const code = isObject(body) && typeof body.code === 'string' ? body.code : 'BFF_UNAVAILABLE';
  return new OwnerBffError(code, response.status);
}

async function fetchCsrf(): Promise<string> {
  if (csrfToken) return csrfToken;
  const response = await fetch('/bff/csrf', {
    method: 'GET',
    credentials: 'same-origin',
    cache: 'no-store',
  });
  if (!response.ok) throw await readError(response);
  const body: unknown = await response.json().catch(() => undefined);
  if (!isObject(body) || typeof body.requestToken !== 'string') {
    throw new OwnerBffError('BFF_UNAVAILABLE', 503);
  }
  csrfToken = body.requestToken;
  return csrfToken;
}

export async function ownerPost<T>(path: string, body: Record<string, unknown>, idempotency = false): Promise<T> {
  const token = await fetchCsrf();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-CSRF-Token': token,
  };
  if (idempotency) headers['Idempotency-Key'] = crypto.randomUUID();

  const response = await fetch(path, {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    headers,
    body: JSON.stringify(body),
  });
  if (!response.ok) throw await readError(response);
  const result: unknown = await response.json().catch(() => undefined);
  if (result === undefined) throw new OwnerBffError('BFF_UNAVAILABLE', 503);
  return result as T;
}

export async function readOwnerSession(): Promise<unknown> {
  return ownerPost<unknown>('/bff/me', {});
}
