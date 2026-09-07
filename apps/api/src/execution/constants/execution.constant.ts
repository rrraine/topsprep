/**
 * Friendly language slug -> Judge0 CE language id (Judge0 1.13.x). Deliberately a small,
 * TOPCIT-relevant set rather than all ~60 Judge0 languages — the Technology domain's coding
 * items are authored against these. Add an entry here (and nowhere else) to support another.
 */
export const SUPPORTED_LANGUAGES = {
  python: 71, // Python (3.8.1)
  java: 62, // Java (OpenJDK 13.0.1)
  c: 50, // C (GCC 7.4.0)
  cpp: 54, // C++ (GCC 7.4.0)
  javascript: 63, // JavaScript (Node.js 12.14.0)
} as const;

export type SupportedLanguage = keyof typeof SUPPORTED_LANGUAGES;

/** Per-test-case limits sent to Judge0. Conservative — these are practice items, not contests. */
export const EXECUTION_CPU_TIME_LIMIT_SECONDS = 5;
export const EXECUTION_MEMORY_LIMIT_KB = 128_000; // 128 MB

/**
 * Polling for the async batch submission. ARCHITECTURE.md §6: a submission queues rather than
 * being rejected, and once the wait passes ~10s we return an explicit `queued` verdict instead
 * of holding the request open indefinitely.
 */
export const EXECUTION_POLL_INTERVAL_MS = 500;
export const EXECUTION_MAX_POLL_MS = 10_000;

/** Judge0 submission status ids — https://ce.judge0.com/#statuses-and-languages-status */
export const JUDGE0_STATUS = {
  IN_QUEUE: 1,
  PROCESSING: 2,
  ACCEPTED: 3,
  WRONG_ANSWER: 4,
  TIME_LIMIT_EXCEEDED: 5,
  COMPILATION_ERROR: 6,
  /** 7..12 are the individual runtime-error signals (SIGSEGV, SIGXFSZ, SIGFPE, SIGABRT, NZEC, other). */
  RUNTIME_ERROR_MIN: 7,
  RUNTIME_ERROR_MAX: 12,
  INTERNAL_ERROR: 13,
  EXEC_FORMAT_ERROR: 14,
} as const;
