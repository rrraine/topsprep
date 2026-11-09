import type { ApiErrorResponse } from '@topsprep/types';

/**
 * @description Thrown by a guarded API call on a non-OK response, carrying the HTTP status so a
 * caller can branch on it (401 → invalid credentials, 409 → duplicate, etc.) without re-parsing
 * the body. Each app's `lib/auth-api.ts` re-exports this as `AuthApiError` — same class, so
 * existing `instanceof AuthApiError` checks across both apps keep working unchanged.
 */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    /** Seconds to wait before retrying, from a 429's `Retry-After` header (else `undefined`). */
    public readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * @description Parses a failed response's JSON body as the backend's `ApiErrorResponse` shape
 * (`apps/api/src/common/filters/`, `ValidationPipe`'s own failure body). `null` if the body isn't
 * JSON — never throws.
 */
export async function readApiErrorBody(
  response: Response,
): Promise<Partial<ApiErrorResponse> | null> {
  try {
    return (await response.json()) as Partial<ApiErrorResponse>;
  } catch {
    return null;
  }
}

/**
 * @description Reads a failed response's `ApiErrorResponse` body and resolves to its user-facing
 * `message`, joining a `ValidationPipe` field-error array into one string. Falls back to
 * `fallback` — a plain string, or a function of the response for a status-specific default — when
 * the body isn't JSON or carries no message. Never throws.
 */
export async function readApiErrorMessage(
  response: Response,
  fallback: string | ((response: Response) => string),
): Promise<string> {
  const body = await readApiErrorBody(response);
  if (Array.isArray(body?.message)) return body.message.join(' ');
  if (typeof body?.message === 'string' && body.message) return body.message;
  return typeof fallback === 'function' ? fallback(response) : fallback;
}

/**
 * @description Reads a response's `Retry-After` header as whole seconds, or `undefined` if it is
 * missing or isn't a positive number (the backend always sends seconds, never an HTTP date).
 */
export function readRetryAfterSeconds(response: Response): number | undefined {
  const seconds = Number(response.headers.get('Retry-After'));
  return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : undefined;
}
