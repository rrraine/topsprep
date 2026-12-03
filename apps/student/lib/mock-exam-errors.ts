/** Thrown when an attempt is no longer open (submitted, or auto-submitted at the deadline) — the
 *  exam page sends the student to the result instead. */
export class MockExamClosedError extends Error {}

/** A failed Mock Exam request that carries the HTTP status, so a retry can tell "the server will
 *  never accept this" (400/404/413) from "try again" (offline, 5xx, 429). */
export class MockExamRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** How long one autosave may take before it is abandoned and retried. Without it a stalled
 *  connection leaves the request hanging forever, so the save never fails, never retries, and
 *  Submit waits on it for good. */
export const SAVE_ANSWER_TIMEOUT_MS = 15_000;

/** True when retrying can never help: the server understood and refused the answer (too large,
 *  malformed, not part of the exam), or the exam is closed. Offline errors, timeouts, 401, 429 and
 *  5xx are worth retrying. */
export function isPermanentSaveError(error: unknown): boolean {
  if (error instanceof MockExamClosedError) return true;
  return (
    error instanceof MockExamRequestError &&
    (error.status === 400 || error.status === 404 || error.status === 413)
  );
}
