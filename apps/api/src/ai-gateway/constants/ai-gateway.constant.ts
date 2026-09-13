export const GEMINI_API_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';

/**
 * Request timeout for a Gemini call. Generous relative to the app's usual ≤500ms p95 NFR —
 * AI generation calls are explicitly excluded from that target (SP1-86 AC #3) — but still bounded
 * so a hung upstream call can't block the caller's item-feedback flow indefinitely.
 */
export const AI_GATEWAY_TIMEOUT_MS = 8_000;

/** Keeps a per-item explanation short — a few sentences, not an essay. */
export const AI_GATEWAY_MAX_OUTPUT_TOKENS = 220;

/**
 * Returned instead of throwing when the Gateway can't produce a real explanation in time —
 * callers treat this as content, not an error (SP1-86 AC #3: never block item-feedback on AI).
 */
export const AI_GATEWAY_FALLBACK_EXPLANATION =
  "We couldn't generate an explanation right now. Please try again in a moment.";
