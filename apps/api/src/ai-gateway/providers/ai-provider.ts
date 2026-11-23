import type { AiFailureReason } from '../interfaces/ai-grading.interface.js';

/**
 * An AI call that did not produce text, with what went wrong and whether trying again could help.
 * Internal to the gateway — it never escapes: the public methods turn it into a `succeeded: false`
 * result carrying the `reason`.
 */
export class AiCallError extends Error {
  constructor(
    message: string,
    readonly reason: AiFailureReason,
    readonly retryable: boolean,
    /** The provider's own "try again in" hint, when it sent one. */
    readonly retryAfterMs?: number,
    /** A *daily* quota — retrying within the day cannot help. */
    readonly dailyQuota = false,
  ) {
    super(message);
  }
}

export function toAiCallError(error: unknown): AiCallError {
  if (error instanceof AiCallError) return error;
  return new AiCallError(
    error instanceof Error ? error.message : String(error),
    'unavailable',
    false,
  );
}

export interface GenerateOptions {
  maxOutputTokens: number;
  timeoutMs: number;
  temperature: number;
}

/** One external AI service the gateway can send a "reply in JSON" prompt to. */
export interface AiProvider {
  /** Stable id used in logs, Redis keys and `AI_PROVIDER_ORDER` (`groq`, `gemini`). */
  readonly name: string;
  /** Resolves to the model's JSON text, or throws an `AiCallError`. */
  generateJson(prompt: string, options: GenerateOptions): Promise<string | undefined>;
}

/** Reads a `Retry-After` header (seconds) off a response, if present and sane. */
export function readRetryAfterMs(response: Response): number | undefined {
  const raw = response.headers?.get?.('retry-after');
  const seconds = raw ? Number(raw) : Number.NaN;
  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : undefined;
}

/**
 * Sends one request and turns every way it can fail into an `AiCallError` (timeout, unreachable,
 * 429 quota, 5xx, other 4xx). `isDailyQuota` decides whether a 429 body means the *daily* quota is
 * spent — provider-specific wording. Returns the successful `Response`.
 */
export async function postJson(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  isDailyQuota: (body: string) => boolean,
): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  } catch (error) {
    const name = (error as { name?: string }).name;
    if (name === 'TimeoutError' || name === 'AbortError') {
      throw new AiCallError(`The AI call timed out after ${timeoutMs}ms`, 'timeout', true);
    }
    throw new AiCallError(
      `Could not reach the AI API: ${(error as Error).message}`,
      'unavailable',
      true,
    );
  }

  if (response.ok) return response;

  const detail = await response.text().catch(() => '');
  const message =
    `AI API returned ${response.status}` + (detail ? `: ${detail.slice(0, 200)}` : '');
  const retryAfterMs = readRetryAfterMs(response);
  if (response.status === 429) {
    const daily = isDailyQuota(detail);
    throw new AiCallError(message, 'quota', !daily, retryAfterMs, daily);
  }
  if (response.status === 408 || response.status === 504) {
    throw new AiCallError(message, 'timeout', true, retryAfterMs);
  }
  // Server-side trouble clears on its own; anything else (a bad key, a bad request) won't.
  throw new AiCallError(message, 'unavailable', response.status >= 500, retryAfterMs);
}
