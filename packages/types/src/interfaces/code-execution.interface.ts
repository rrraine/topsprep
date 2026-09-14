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

/**
 * Where a `POST /student/practice/run-code` request originated. `execution/` itself is
 * context-agnostic and always returns a full `CodeExecutionResult`; `student/` reads this to
 * decide whether to redact the verdict before the response leaves the backend.
 * - `practice` — Study Area / Zen Mode. The full result is returned.
 * - `mock-exam` — the run happens inside a Mock Exam attempt, so `student/` maps the result to a
 *   `MockExamRunResult` first (design rule #5: no feedback during the attempt).
 */
export type RunCodeContext = 'practice' | 'mock-exam';

/**
 * The Mock Exam-safe view of a run: compile status plus raw stdout/stderr per case, with every
 * pass/fail signal removed — no `verdict`, no pass counts, no per-case `passed`/`status`.
 * `student/` derives this from a full `CodeExecutionResult` whenever a run's context is
 * `mock-exam`, so a student cannot read test outcomes off the network response mid-attempt
 * (design rule #5). The withholding is the caller module's job, never `execution/`'s.
 */
export interface MockExamRunResult {
  /** `true` once the program compiled and executed (whatever the test outcomes were). */
  ran: boolean;
  /** `true` when Judge0 was still working past the wait budget — the client lets the student retry. */
  queued: boolean;
  /** Set only on a compilation error — the program never ran. */
  compileOutput: string | null;
  /** Raw streams per case, in test-case order. Empty on a compilation error or a queued run. */
  cases: MockExamRunCase[];
}

/** One case's raw output in a `MockExamRunResult` — no verdict, by design. */
export interface MockExamRunCase {
  name?: string;
  stdout: string;
  stderr: string;
  /** Wall-clock run time in seconds as reported by the runner, or `null` if it never ran. */
  timeSeconds: number | null;
}
