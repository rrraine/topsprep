/**
 * One test case for a coding practice item: the submitted program is run with `stdin` on its
 * standard input and its stdout is compared against `expectedOutput`. Trailing whitespace is
 * ignored on both sides (Judge0's default comparison), so a missing/extra final newline is not
 * a failure.
 */
export interface CodeTestCase {
  stdin: string;
  expectedOutput: string;
  /** Optional label surfaced to the student (e.g. "example 1", "hidden"). Not sent to the runner. */
  name?: string;
}

/** What the Student API hands the Execution Service on a coding-item submission. */
export interface CodeExecutionRequest {
  /** A key of the backend's supported-language map (e.g. `'python'`, `'java'`, `'c'`). */
  language: string;
  sourceCode: string;
  testCases: CodeTestCase[];
}

export type TestCaseStatus =
  'passed' | 'wrong-output' | 'runtime-error' | 'time-limit-exceeded' | 'internal-error';

/** Per-test-case outcome. */
export interface TestCaseResult {
  name?: string;
  passed: boolean;
  status: TestCaseStatus;
  /** Judge0's human-readable status ("Accepted", "Wrong Answer", "Time Limit Exceeded", ...). */
  statusLabel: string;
  stdout: string;
  stderr: string;
  /** Wall-clock run time in seconds as reported by the runner, or `null` if it never ran. */
  timeSeconds: number | null;
  /** Peak memory in kilobytes, or `null`. */
  memoryKb: number | null;
}

export type ExecutionVerdict = 'passed' | 'failed' | 'compilation-error' | 'queued';

/**
 * The Execution Service's full result for a submission. It always returns everything — the Mock
 * Exam flow is responsible for withholding per-test-case feedback until after the attempt
 * (design rule #5), not this service.
 *
 * `verdict`:
 * - `passed` — every test case accepted.
 * - `failed` — the program compiled and ran but at least one test case did not pass.
 * - `compilation-error` — the program never ran; see `compileOutput`.
 * - `queued` — the runner was still working past the wait budget; the caller should poll/retry
 *   (ARCHITECTURE.md §6).
 */
export interface CodeExecutionResult {
  verdict: ExecutionVerdict;
  passedCount: number;
  totalCount: number;
  /** Set only when `verdict` is `'compilation-error'`. */
  compileOutput: string | null;
  /** Empty when `verdict` is `'compilation-error'` or `'queued'`. */
  testCaseResults: TestCaseResult[];
}
