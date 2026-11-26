/**
 * Stable error contract of the API: every non-2xx response body is
 * `{ code, message, details?, fields? }`. Clients branch on `code` only.
 */
export type ErrorCode =
  | 'VALIDATION'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NO_ACCESS'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'INVALID_CREDENTIALS'
  | 'ACCOUNT_SUSPENDED'
  | 'ACCOUNT_PENDING'
  | 'ACCOUNT_REJECTED'
  | 'PHONE_REQUIRED'
  | 'LOCKED'
  | 'WRONG_PASSWORD'
  | 'WRONG_CODE'
  | 'FILE_TOO_LARGE'
  | 'BAD_FILE_TYPE'
  | 'RATE_LIMITED'
  | 'SERVICE_UNAVAILABLE'
  | 'INTERNAL';

export const STATUS_OF: Record<ErrorCode, number> = {
  VALIDATION: 400,
  WRONG_PASSWORD: 400,
  WRONG_CODE: 400,
  UNAUTHORIZED: 401,
  INVALID_CREDENTIALS: 401,
  FORBIDDEN: 403,
  NO_ACCESS: 403,
  ACCOUNT_SUSPENDED: 403,
  ACCOUNT_PENDING: 403,
  ACCOUNT_REJECTED: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  PHONE_REQUIRED: 409,
  FILE_TOO_LARGE: 413,
  BAD_FILE_TYPE: 415,
  LOCKED: 429,
  RATE_LIMITED: 429,
  SERVICE_UNAVAILABLE: 503,
  INTERNAL: 500,
};

export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    message?: string,
    readonly details?: Record<string, unknown>,
    readonly fields?: Record<string, string>,
  ) {
    super(message ?? code);
    this.name = 'AppError';
  }

  get status(): number {
    return STATUS_OF[this.code];
  }
}

export const notFound = (what = 'resource') => new AppError('NOT_FOUND', `${what} not found`);

/** A state conflict; `reason` is a stable machine string useful in logs and tests. */
export const conflict = (reason: string, details?: Record<string, unknown>) =>
  new AppError('CONFLICT', reason, { reason, ...details });

export const validation = (fields: Record<string, string>, message = 'invalid input') =>
  new AppError('VALIDATION', message, undefined, fields);
