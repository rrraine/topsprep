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

/** Tries per AI call (the first attempt plus retries) for quota/timeout/server/unusable-reply
 *  failures. Three covers a brief per-minute quota blip without hammering a struggling service. */
export const AI_GATEWAY_MAX_ATTEMPTS = 3;

/** Wait before retry n (1-based): this x 2^(n-1), plus jitter — unless the provider's own
 *  `Retry-After` is longer. */
export const AI_GATEWAY_RETRY_BASE_DELAY_MS = 1_500;

/** Longest a single retry will wait, whatever the provider asks for. */
export const AI_GATEWAY_RETRY_MAX_DELAY_MS = 15_000;

/** Total time one grading call may spend across all its attempts and waits. A retry that would
 *  push past this is skipped, so a struggling AI can't hold a submission for minutes. */
export const AI_GATEWAY_TOTAL_BUDGET_MS = 60_000;

/** Default cap on AI calls running at once, across every student (`AI_MAX_CONCURRENT_CALLS`). */
export const AI_GATEWAY_DEFAULT_MAX_CONCURRENT = 4;

/** Default cap on AI calls started per minute, across every student (`AI_MAX_CALLS_PER_MINUTE`;
 *  0 = no per-minute cap). Set it to your plan's requests-per-minute. */
export const AI_GATEWAY_DEFAULT_MAX_PER_MINUTE = 30;

/** How long a *per-minute* quota failure (still failing after retries) marks AI as busy. The
 *  daily-quota flag above lasts a day; this one clears itself in about a minute. */
export const AI_BUSY_TTL_SECONDS = 90;

/** Output room for a multi-part answer: a base plus a share per part. */
export const AI_GATEWAY_PARTS_BASE_OUTPUT_TOKENS = 256;
export const AI_GATEWAY_PARTS_OUTPUT_TOKENS_PER_PART = 256;
export const AI_GATEWAY_PARTS_MAX_OUTPUT_TOKENS = 2_048;

export const GROQ_API_BASE_URL = 'https://api.groq.com/openai/v1';

/** Tries on a provider that has a backup behind it, before handing over: the first attempt plus
 *  one retry. The last provider in line still gets the full `AI_GATEWAY_MAX_ATTEMPTS`. */
export const AI_GATEWAY_ATTEMPTS_BEFORE_FAILOVER = 2;

/** Default cap on Groq calls started per minute (`AI_GROQ_MAX_CALLS_PER_MINUTE`; 0 = no cap). */
export const AI_GATEWAY_DEFAULT_GROQ_MAX_PER_MINUTE = 25;
