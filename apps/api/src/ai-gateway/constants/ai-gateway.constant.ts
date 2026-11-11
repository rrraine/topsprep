export const GEMINI_API_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';

/**
 * Grading reads a whole answer against a multi-row rubric — generous relative to the app's usual
 * ≤500ms p95 NFR (AI generation calls are explicitly excluded from that target, SP1-86 AC #3) —
 * but still bounded so a hung call ends as `succeeded: false` (an ungraded response) rather than a
 * hanging submission.
 */
export const AI_GATEWAY_GRADING_TIMEOUT_MS = 20_000;

/** Room for one JSON object: a match percentage per rubric row, plus overall feedback. */
export const AI_GATEWAY_GRADING_MAX_OUTPUT_TOKENS = 512;

/** Hard cap on the student-answer text placed in a grading prompt — answers are word-capped
 *  (≤450 words) and diagrams are pre-condensed, so this only trims abuse, not real answers. */
export const AI_GATEWAY_MAX_ANSWER_CHARS = 20_000;

/** How long a quota-exhausted AI call (Gemini 429 `RESOURCE_EXHAUSTED`) marks the whole app's AI
 *  grading as unavailable — the free-tier daily quota this guards against resets about once a
 *  day, not within minutes, so this is a day, not the usual short rate-limit window. */
export const AI_UNAVAILABLE_TTL_SECONDS = 86_400;

/** Shared Redis key — one flag for the whole app, since the Gemini quota is per API key, not
 *  per account. */
export const AI_UNAVAILABLE_REDIS_KEY = 'ai-gateway:unavailable';
