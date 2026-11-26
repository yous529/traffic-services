import { ApiError, NetworkError, type ApiErrorCode } from '../errors';
import type { ListParams } from '../../domain/models';

const TOKEN_KEY = 'traffic-admin.token';

export function readToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function storeToken(token: string | null): void {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable: the session will not survive a reload */
  }
}

/** Server error codes (backend/src/lib/errors.ts) → the admin's error codes. */
function toAdminCode(code: unknown, status: number): ApiErrorCode {
  switch (code) {
    case 'INVALID_CREDENTIALS':
    case 'ACCOUNT_SUSPENDED':
    case 'NO_ACCESS':
    case 'NOT_FOUND':
    case 'CONFLICT':
    case 'VALIDATION':
    case 'UNAUTHORIZED':
      return code;
    case 'FORBIDDEN':
      return 'NO_ACCESS';
    case 'PHONE_REQUIRED':
      return 'CONFLICT';
    default:
      return status === 401 ? 'UNAUTHORIZED' : status === 404 ? 'NOT_FOUND' : status === 409 ? 'CONFLICT' : status === 400 ? 'VALIDATION' : 'SERVER';
  }
}

export interface HttpClient {
  get<T>(path: string, query?: Record<string, string | number | undefined>): Promise<T>;
  post<T>(path: string, body?: unknown): Promise<T>;
  put<T>(path: string, body: unknown): Promise<T>;
  /** Authenticated GET returning the raw response (downloads). */
  raw(path: string, query?: Record<string, string | number | undefined>): Promise<Response>;
}

export function createHttpClient(baseUrl: string): HttpClient {
  const url = (path: string, query?: Record<string, string | number | undefined>) => {
    // An empty base URL means the API is served from the same origin (deployed build).
    const u = new URL(`${baseUrl}${path}`, window.location.origin);
    for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined && v !== '') u.searchParams.set(k, String(v));
    return u.toString();
  };

  async function send(method: string, path: string, body?: unknown, query?: Record<string, string | number | undefined>): Promise<Response> {
    const token = readToken();
    let res: Response;
    try {
      res = await fetch(url(path, query), {
        method,
        headers: {
          ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new NetworkError();
    }
    if (!res.ok) {
      let payload: { code?: unknown; message?: string } = {};
      try {
        payload = (await res.json()) as typeof payload;
      } catch {
        /* non-JSON error body */
      }
      throw new ApiError(toAdminCode(payload.code, res.status), payload.message);
    }
    return res;
  }

  const json = async <T>(res: Response): Promise<T> => (res.status === 204 ? (undefined as T) : ((await res.json()) as T));

  return {
    get: async (path, query) => json(await send('GET', path, undefined, query)),
    post: async (path, body) => json(await send('POST', path, body)),
    put: async (path, body) => json(await send('PUT', path, body)),
    raw: (path, query) => send('GET', path, undefined, query),
  };
}

/** ListParams → `?page=&pageSize=&search=&sortBy=&sortDir=&<filter>=` */
export function listQuery(params: ListParams): Record<string, string | number | undefined> {
  return {
    page: params.page,
    pageSize: params.pageSize,
    search: params.search?.trim() || undefined,
    sortBy: params.sortBy,
    sortDir: params.sortBy ? params.sortDir : undefined,
    ...(params.filters ?? {}),
  };
}
