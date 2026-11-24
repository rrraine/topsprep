import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import type {
  CodeExecutionRequest,
  CodeExecutionResult,
  TestCaseResult,
  TestCaseStatus,
} from '@topsprep/types';
import { AppConfigService } from '../config/app-config.service.js';
import {
  EXECUTION_CPU_TIME_LIMIT_SECONDS,
  EXECUTION_MAX_POLL_MS,
  EXECUTION_MEMORY_LIMIT_KB,
  EXECUTION_POLL_INTERVAL_MS,
  JUDGE0_STATUS,
  SUPPORTED_LANGUAGES,
  type SupportedLanguage,
} from './constants/execution.constant.js';

interface Judge0Submission {
  language_id: number;
  source_code: string;
  stdin: string;
  expected_output: string;
  cpu_time_limit: number;
  memory_limit: number;
}

interface Judge0Result {
  stdout: string | null;
  stderr: string | null;
  compile_output: string | null;
  message: string | null;
  time: string | null;
  memory: number | null;
  status: { id: number; description: string };
}

const RUNNER_FIELDS = 'stdout,stderr,compile_output,message,time,memory,status';
const REQUEST_TIMEOUT_MS = EXECUTION_MAX_POLL_MS + 5_000;

/** Text fields Judge0 returns base64-encoded when `base64_encoded=true`. */
const ENCODED_RESULT_FIELDS = ['stdout', 'stderr', 'compile_output', 'message'] as const;

const toBase64 = (text: string): string => Buffer.from(text, 'utf8').toString('base64');
const fromBase64 = (encoded: string | null): string | null =>
  encoded === null ? null : Buffer.from(encoded, 'base64').toString('utf8');

/**
 * @description The only path from this backend to Judge0 (design rule #6, ARCHITECTURE.md §4).
 * Runs a coding practice item's source against each of its test cases and returns a pass/fail
 * per case plus an overall verdict.
 *
 * Flow: one `POST /submissions/batch` submits every test case as a separate Judge0 submission
 * (same source, different stdin/expected_output), then `GET /submissions/batch` is polled with a
 * fixed cap. Everything crosses the wire base64-encoded: with `base64_encoded=false` Judge0 refuses
 * to return output that isn't valid UTF-8 (e.g. GCC diagnostics with typographic quotes) and the
 * poll fails, which surfaced as a 503 on every C/C++ compile error. If the batch is still running past `EXECUTION_MAX_POLL_MS` the call returns a
 * `queued` verdict rather than blocking further (ARCHITECTURE.md §6) — the caller retries.
 *
 * This service never decides *whether* the student sees the result — the Mock Exam flow withholds
 * feedback during an attempt (design rule #5); here the full result is always returned.
 */
@Injectable()
export class ExecutionService {
  private readonly logger = new Logger(ExecutionService.name);
  private readonly baseUrl: string;
  private readonly authToken: string;

  constructor(appConfig: AppConfigService) {
    this.baseUrl = appConfig.judge0BaseUrl.replace(/\/+$/, '');
    this.authToken = appConfig.judge0AuthToken;
  }

  /**
   * @description Compiles and runs `request.sourceCode` in `request.language` once per test case.
   * @param request - Language slug, source, and one or more test cases.
   */
  async run(request: CodeExecutionRequest): Promise<CodeExecutionResult> {
    if (!(request.language in SUPPORTED_LANGUAGES)) {
      throw new BadRequestException(
        `Unsupported language "${request.language}". Supported: ${Object.keys(SUPPORTED_LANGUAGES).join(', ')}`,
      );
    }
    if (request.testCases.length === 0) {
      throw new BadRequestException('At least one test case is required');
    }
    const languageId = SUPPORTED_LANGUAGES[request.language as SupportedLanguage];

    const submissions: Judge0Submission[] = request.testCases.map((testCase) => ({
      language_id: languageId,
      source_code: toBase64(request.sourceCode),
      stdin: toBase64(testCase.stdin),
      expected_output: toBase64(testCase.expectedOutput),
      cpu_time_limit: EXECUTION_CPU_TIME_LIMIT_SECONDS,
      memory_limit: EXECUTION_MEMORY_LIMIT_KB,
    }));

    const tokens = await this.createBatch(submissions);
    const results = await this.pollBatch(tokens);

    if (results === null) {
      return {
        verdict: 'queued',
        passedCount: 0,
        totalCount: request.testCases.length,
        compileOutput: null,
        testCaseResults: [],
      };
    }

    // A compilation error belongs to the program, not a single test case — Judge0 reports it on
    // every submission in the batch. Collapse it into one top-level result.
    const compileError = results.find(
      (result) => result.status.id === JUDGE0_STATUS.COMPILATION_ERROR,
    );
    if (compileError) {
      return {
        verdict: 'compilation-error',
        passedCount: 0,
        totalCount: request.testCases.length,
        compileOutput: (compileError.compile_output ?? '').trim() || 'Compilation failed',
        testCaseResults: [],
      };
    }

    const testCaseResults = results.map((result, index) =>
      this.toTestCaseResult(result, request.testCases[index]?.name),
    );
    const passedCount = testCaseResults.filter((result) => result.passed).length;

    return {
      verdict: passedCount === testCaseResults.length ? 'passed' : 'failed',
      passedCount,
      totalCount: testCaseResults.length,
      compileOutput: null,
      testCaseResults,
    };
  }

  private async createBatch(submissions: Judge0Submission[]): Promise<string[]> {
    const body = await this.request<Array<{ token?: string }>>(
      'POST',
      '/submissions/batch?base64_encoded=true',
      { submissions },
    );
    const tokens = body
      .map((entry) => entry.token)
      .filter((token): token is string => typeof token === 'string' && token.length > 0);

    if (tokens.length !== submissions.length) {
      throw new ServiceUnavailableException(
        'Code execution service rejected one or more submissions',
      );
    }
    return tokens;
  }

  /** @returns the per-token results, or `null` if the batch is still running past the cap. */
  private async pollBatch(tokens: string[]): Promise<Judge0Result[] | null> {
    const query = `tokens=${tokens.join(',')}&base64_encoded=true&fields=${RUNNER_FIELDS}`;
    const maxAttempts = Math.max(1, Math.ceil(EXECUTION_MAX_POLL_MS / EXECUTION_POLL_INTERVAL_MS));

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      const { submissions } = await this.request<{ submissions: Judge0Result[] }>(
        'GET',
        `/submissions/batch?${query}`,
      );
      const stillRunning = submissions.some(
        (submission) =>
          submission.status.id === JUDGE0_STATUS.IN_QUEUE ||
          submission.status.id === JUDGE0_STATUS.PROCESSING,
      );
      if (!stillRunning) return submissions.map((submission) => this.decodeResult(submission));
      if (attempt < maxAttempts - 1) await this.sleep(EXECUTION_POLL_INTERVAL_MS);
    }
    return null;
  }

  private decodeResult(result: Judge0Result): Judge0Result {
    const decoded = { ...result };
    for (const field of ENCODED_RESULT_FIELDS) decoded[field] = fromBase64(result[field]);
    return decoded;
  }

  private toTestCaseResult(result: Judge0Result, name?: string): TestCaseResult {
    const statusId = result.status.id;
    let status: TestCaseStatus;
    if (statusId === JUDGE0_STATUS.ACCEPTED) status = 'passed';
    else if (statusId === JUDGE0_STATUS.WRONG_ANSWER) status = 'wrong-output';
    else if (statusId === JUDGE0_STATUS.TIME_LIMIT_EXCEEDED) status = 'time-limit-exceeded';
    else if (
      statusId >= JUDGE0_STATUS.RUNTIME_ERROR_MIN &&
      statusId <= JUDGE0_STATUS.RUNTIME_ERROR_MAX
    )
      status = 'runtime-error';
    else status = 'internal-error';

    if (status === 'internal-error') {
      // Status 13/14 (or anything unexpected) is an infrastructure problem, not the student's
      // code — e.g. the isolate sandbox failing. Worth a log line; see
      // docs/instructions/CODE-EXECUTION-JUDGE0.md.
      this.logger.warn(`Judge0 returned status ${statusId} (${result.status.description})`);
    }

    return {
      name,
      passed: status === 'passed',
      status,
      statusLabel: result.status.description,
      stdout: (result.stdout ?? '').trimEnd(),
      stderr: (result.stderr ?? result.message ?? '').trimEnd(),
      timeSeconds: result.time === null ? null : Number(result.time),
      memoryKb: result.memory,
    };
  }

  private async request<T>(method: 'GET' | 'POST', path: string, jsonBody?: unknown): Promise<T> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'X-Auth-Token': this.authToken,
        },
        body: jsonBody === undefined ? undefined : JSON.stringify(jsonBody),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      throw new ServiceUnavailableException(
        `Could not reach the code execution service: ${(error as Error).message}`,
      );
    }

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new ServiceUnavailableException(
        `Code execution service returned ${response.status}` +
          (detail ? `: ${detail.slice(0, 200)}` : ''),
      );
    }
    return (await response.json()) as T;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
