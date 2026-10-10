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
 * Grading reads a whole answer against a multi-row rubric — slower than a short explanation, but
 * still bounded so a hung call ends as `succeeded: false` (an ungraded response) rather than a
 * hanging submission.
 */
export const AI_GATEWAY_GRADING_TIMEOUT_MS = 20_000;

/** Room for one JSON object: a match percentage + one-line comment per rubric row, plus feedback. */
export const AI_GATEWAY_GRADING_MAX_OUTPUT_TOKENS = 1_024;

/** One or two sentences for the Study Roadmap's "why this topic" line. */
export const AI_GATEWAY_ROADMAP_REASON_MAX_OUTPUT_TOKENS = 120;

/** A short paragraph for the Mock Exam performance report. */
export const AI_GATEWAY_REPORT_MAX_OUTPUT_TOKENS = 320;

/** Hard cap on the student-answer text placed in a grading prompt — answers are word-capped
 *  (≤450 words) and diagrams are pre-condensed, so this only trims abuse, not real answers. */
export const AI_GATEWAY_MAX_ANSWER_CHARS = 20_000;

/**
 * Returned instead of throwing when the Gateway can't produce a real explanation in time —
 * callers treat this as content, not an error (SP1-86 AC #3: never block item-feedback on AI).
 */
export const AI_GATEWAY_FALLBACK_EXPLANATION =
  "We couldn't generate an explanation right now. Please try again in a moment.";
