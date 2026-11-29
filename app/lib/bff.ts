export type Person = {
  displayName: string;
  email: string | null;
  mobile: string | null;
  status: 'Active';
  recoveryEnrollmentRequired: boolean;
};

type SessionResponse = {person: Person};
type CsrfResponse = {requestToken: string};
type LoginRequest = {mobile: string; password: string};

type ErrorBody = {code?: unknown; retryAfterSeconds?: unknown};

export class BffError extends Error {
  constructor(readonly code: string, readonly retryAfterSeconds = 0) {
    super(code);
    this.name = 'BffError';
  }
}

let csrfToken: string | undefined;

export function forgetCsrf() {
  csrfToken = undefined;
}

async function withinCookieLock<T>(action: () => Promise<T>): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks) {
    return navigator.locks.request('araz-bff-cookie-transition', action);
  }
  return action();
}

async function fetchCsrf(): Promise<void> {
  let response: Response;
  try {
    response = await fetch('/bff/csrf', {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
    });
  } catch {
    throw new BffError('BFF_UNAVAILABLE');
  }

  if (!response.ok) throw await readError(response, 60);
  const data: unknown = await response.json().catch(() => undefined);
  if (!isObject(data) || typeof data.requestToken !== 'string' || data.requestToken.length < 32 || data.requestToken.length > 4096) {
    throw new BffError('BFF_UNAVAILABLE');
  }
  csrfToken = data.requestToken;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

async function readError(response: Response, maximumRetry: number): Promise<BffError> {
  const body: unknown = response.status === 204 ? undefined : await response.json().catch(() => undefined);
  const code = isObject(body) && typeof body.code === 'string' ? body.code : 'BFF_UNAVAILABLE';
  const retryHeader = Number(response.headers.get('Retry-After'));
  const retryBody = isObject(body) ? body.retryAfterSeconds : undefined;
  const retryAfterSeconds = Number.isInteger(retryHeader) && retryHeader >= 1 && retryHeader <= maximumRetry && retryHeader === retryBody
    ? retryHeader
    : 0;
  return new BffError(code, retryAfterSeconds);
}

async function readJson<T>(response: Response): Promise<T> {
  if (!response.ok) throw await readError(response, 60);
  if (response.status === 204) return undefined as T;
  const body: unknown = await response.json().catch(() => undefined);
  if (body === undefined) throw new BffError('BFF_UNAVAILABLE');
  return body as T;
}

async function post<T>(path: string, body: Record<string, never> | LoginRequest): Promise<T> {
  const response = await withinCookieLock(async () => {
    await fetchCsrf();
    let result: Response;
    try {
      result = await fetch(path, {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken!,
        },
        body: JSON.stringify(body),
      });
    } catch {
      throw new BffError('BFF_UNAVAILABLE');
    }

    // Login/logout may rotate or clear the CSRF cookie. Refresh its paired request
    // token after the browser has applied response cookies; never retry the command.
    if (result.ok && (path === '/bff/login' || path === '/bff/logout')) {
      forgetCsrf();
      try {
        await fetchCsrf();
      } catch {
        forgetCsrf();
      }
    }
    return result;
  });
  return readJson<T>(response);
}

export async function readSession(): Promise<Person> {
  const result = await post<SessionResponse>('/bff/me', {});
  if (!isObject(result) || !isObject(result.person) || typeof result.person.displayName !== 'string') {
    throw new BffError('BFF_UNAVAILABLE');
  }
  return result.person as Person;
}

export async function login(mobile: string, password: string): Promise<Person> {
  const result = await post<SessionResponse>('/bff/login', {mobile, password});
  if (!isObject(result) || !isObject(result.person) || typeof result.person.displayName !== 'string') {
    throw new BffError('BFF_UNAVAILABLE');
  }
  return result.person as Person;
}

export async function logout(): Promise<void> {
  try {
    await post<void>('/bff/logout', {});
  } catch (error) {
    // The B1 contract treats an already-terminal session as logout success.
    if (error instanceof BffError && error.code === 'REAUTHENTICATION_REQUIRED') return;
    throw error;
  }
}
