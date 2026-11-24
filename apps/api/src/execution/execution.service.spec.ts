import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { vi } from 'vitest';
import type { CodeExecutionRequest } from '@topsprep/types';
import { AppConfigService } from '../config/app-config.service.js';
import { ExecutionService } from './execution.service.js';

// --- helpers -----------------------------------------------------------------

/** A fetch() Response stub with a 2xx status. */
const ok = (data: unknown): Partial<Response> => ({
  ok: true,
  status: 200,
  json: async () => data,
  text: async () => '',
});

/** A fetch() Response stub with a non-2xx status. */
const httpError = (status: number, body = ''): Partial<Response> => ({
  ok: false,
  status,
  json: async () => ({}),
  text: async () => body,
});

const b64 = (text: string): string => Buffer.from(text, 'utf8').toString('base64');
const unb64 = (encoded: string): string => Buffer.from(encoded, 'base64').toString('utf8');

/**
 * A Judge0 batch-result entry. Text fields are given in plain text and base64-encoded here,
 * the way Judge0 returns them with `base64_encoded=true`.
 */
const j0 = (
  id: number,
  description: string,
  extra: Partial<Record<'stdout' | 'stderr' | 'compile_output' | 'message', string>> = {},
): Record<string, unknown> => {
  const encoded = Object.fromEntries(
    Object.entries(extra).map(([key, value]) => [key, value === undefined ? null : b64(value)]),
  );
  return {
    stdout: null,
    stderr: null,
    compile_output: null,
    message: null,
    time: '0.012',
    memory: 860,
    status: { id, description },
    ...encoded,
  };
};

const twoCaseRequest: CodeExecutionRequest = {
  language: 'python',
  sourceCode: 'print(sum(int(x) for x in input().split()))',
  testCases: [
    { name: 'example', stdin: '3 4', expectedOutput: '7' },
    { name: 'hidden', stdin: '10 20', expectedOutput: '30' },
  ],
};

describe('ExecutionService', () => {
  let service: ExecutionService;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ExecutionService,
        {
          provide: AppConfigService,
          useValue: { judge0BaseUrl: 'http://judge0.test/', judge0AuthToken: 'secret-token' },
        },
      ],
    }).compile();

    service = module.get(ExecutionService);
    // Never actually wait between polls.
    vi.spyOn(service as unknown as { sleep(ms: number): Promise<void> }, 'sleep').mockResolvedValue(
      undefined,
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  /** Queues one batch-submit response then the given sequence of batch-poll responses. */
  const mockJudge0 = (tokenCount: number, polls: Array<Record<string, unknown>[]>): void => {
    fetchMock.mockResolvedValueOnce(
      ok(Array.from({ length: tokenCount }, (_, i) => ({ token: `t${i + 1}` }))),
    );
    for (const submissions of polls) {
      fetchMock.mockResolvedValueOnce(ok({ submissions }));
    }
  };

  it('returns verdict "passed" when every test case is accepted', async () => {
    mockJudge0(2, [[j0(3, 'Accepted', { stdout: '7' }), j0(3, 'Accepted', { stdout: '30' })]]);

    const result = await service.run(twoCaseRequest);

    expect(result.verdict).toBe('passed');
    expect(result.passedCount).toBe(2);
    expect(result.totalCount).toBe(2);
    expect(result.testCaseResults).toHaveLength(2);
    expect(result.testCaseResults[0]).toMatchObject({
      name: 'example',
      passed: true,
      status: 'passed',
      statusLabel: 'Accepted',
      stdout: '7',
      timeSeconds: 0.012,
      memoryKb: 860,
    });
  });

  it('returns verdict "failed" and marks the offending case on a wrong answer', async () => {
    mockJudge0(2, [[j0(3, 'Accepted', { stdout: '7' }), j0(4, 'Wrong Answer', { stdout: '31' })]]);

    const result = await service.run(twoCaseRequest);

    expect(result.verdict).toBe('failed');
    expect(result.passedCount).toBe(1);
    expect(result.testCaseResults[0]?.passed).toBe(true);
    expect(result.testCaseResults[1]).toMatchObject({
      name: 'hidden',
      passed: false,
      status: 'wrong-output',
      stdout: '31',
    });
  });

  it('collapses a compilation error into one top-level result', async () => {
    mockJudge0(2, [
      [
        j0(6, 'Compilation Error', { compile_output: 'SyntaxError: invalid syntax\n' }),
        j0(6, 'Compilation Error', { compile_output: 'SyntaxError: invalid syntax\n' }),
      ],
    ]);

    const result = await service.run(twoCaseRequest);

    expect(result.verdict).toBe('compilation-error');
    expect(result.compileOutput).toContain('SyntaxError');
    expect(result.testCaseResults).toEqual([]);
    expect(result.passedCount).toBe(0);
    expect(result.totalCount).toBe(2);
  });

  it('maps a runtime error to status "runtime-error" with stderr text', async () => {
    mockJudge0(2, [
      [
        j0(3, 'Accepted', { stdout: '7' }),
        j0(11, 'Runtime Error (NZEC)', { stderr: 'Traceback (most recent call last): ...' }),
      ],
    ]);

    const result = await service.run(twoCaseRequest);

    expect(result.verdict).toBe('failed');
    expect(result.testCaseResults[1]).toMatchObject({
      passed: false,
      status: 'runtime-error',
      stderr: 'Traceback (most recent call last): ...',
    });
  });

  it('maps a time-limit-exceeded verdict on a test case', async () => {
    const oneCase: CodeExecutionRequest = {
      ...twoCaseRequest,
      testCases: [{ stdin: '1 2', expectedOutput: '3' }],
    };
    mockJudge0(1, [[j0(5, 'Time Limit Exceeded')]]);

    const result = await service.run(oneCase);

    expect(result.verdict).toBe('failed');
    expect(result.testCaseResults[0]).toMatchObject({
      passed: false,
      status: 'time-limit-exceeded',
    });
  });

  it('returns verdict "queued" when the batch never finishes within the poll budget', async () => {
    fetchMock.mockResolvedValueOnce(ok([{ token: 't1' }]));
    fetchMock.mockResolvedValue(ok({ submissions: [j0(2, 'Processing')] })); // always still running

    const result = await service.run({
      ...twoCaseRequest,
      testCases: [{ stdin: '', expectedOutput: '' }],
    });

    expect(result.verdict).toBe('queued');
    expect(result.totalCount).toBe(1);
    expect(result.testCaseResults).toEqual([]);
    // 1 submit + 20 polls (EXECUTION_MAX_POLL_MS / EXECUTION_POLL_INTERVAL_MS).
    expect(fetchMock).toHaveBeenCalledTimes(21);
  });

  it('keeps polling while a submission is still In Queue, then resolves', async () => {
    mockJudge0(1, [
      [j0(1, 'In Queue')],
      [j0(2, 'Processing')],
      [j0(3, 'Accepted', { stdout: 'ok' })],
    ]);

    const result = await service.run({
      ...twoCaseRequest,
      testCases: [{ stdin: '', expectedOutput: 'ok' }],
    });

    expect(result.verdict).toBe('passed');
    expect(fetchMock).toHaveBeenCalledTimes(4); // 1 submit + 3 polls
  });

  it('rejects an unsupported language without calling Judge0', async () => {
    await expect(
      service.run({
        language: 'ruby',
        sourceCode: 'puts 1',
        testCases: [{ stdin: '', expectedOutput: '1' }],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a request with no test cases', async () => {
    await expect(
      service.run({ language: 'python', sourceCode: 'x', testCases: [] }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('surfaces a non-2xx from Judge0 as ServiceUnavailableException', async () => {
    fetchMock.mockResolvedValueOnce(httpError(503, 'upstream down'));
    await expect(service.run(twoCaseRequest)).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('surfaces a network failure as ServiceUnavailableException', async () => {
    fetchMock.mockRejectedValueOnce(new Error('ECONNREFUSED'));
    await expect(service.run(twoCaseRequest)).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('fails when Judge0 does not return a token for every submission', async () => {
    fetchMock.mockResolvedValueOnce(ok([{ token: 't1' }, {}])); // 2 submitted, 1 token back
    await expect(service.run(twoCaseRequest)).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('sends the X-Auth-Token header, the trimmed base URL, and one submission per test case', async () => {
    mockJudge0(2, [[j0(3, 'Accepted'), j0(3, 'Accepted')]]);

    await service.run(twoCaseRequest);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://judge0.test/submissions/batch?base64_encoded=true');
    expect((init.headers as Record<string, string>)['X-Auth-Token']).toBe('secret-token');
    expect(init.method).toBe('POST');

    const body = JSON.parse(init.body as string) as {
      submissions: Array<{
        language_id: number;
        source_code: string;
        stdin: string;
        expected_output: string;
      }>;
    };
    expect(body.submissions).toHaveLength(2);
    const [first] = body.submissions;
    expect(first?.language_id).toBe(71);
    expect(unb64(first?.source_code ?? '')).toBe(twoCaseRequest.sourceCode);
    expect(unb64(first?.stdin ?? '')).toBe('3 4');
    expect(unb64(first?.expected_output ?? '')).toBe('7');

    const [pollUrl] = fetchMock.mock.calls[1] as [string];
    expect(pollUrl).toContain('base64_encoded=true');
  });

  it('decodes non-ASCII compiler output (GCC typographic quotes) instead of failing with 503', async () => {
    const gccError =
      'main.c: In function ‘main’:\nmain.c:3:5: error: expected ‘;’ before ‘}’ token\n';
    mockJudge0(1, [[j0(6, 'Compilation Error', { compile_output: gccError })]]);

    const result = await service.run({
      language: 'c',
      sourceCode: 'int main() { return 0 }',
      testCases: [{ stdin: '', expectedOutput: '' }],
    });

    expect(result.verdict).toBe('compilation-error');
    expect(result.compileOutput).toBe(gccError.trim());
  });
});
