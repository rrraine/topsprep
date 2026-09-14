import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import type { ExplanationRequest } from '@topsprep/types';
import { AppConfigService } from '../config/app-config.service.js';
import { AiGatewayService } from './ai-gateway.service.js';
import { AI_GATEWAY_FALLBACK_EXPLANATION } from './constants/ai-gateway.constant.js';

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

/** A Gemini `generateContent` success body carrying one candidate's text. */
const geminiText = (text: string): Record<string, unknown> => ({
  candidates: [{ content: { parts: [{ text }] } }],
});

const mcqRequest: ExplanationRequest = {
  itemId: 'item-1',
  itemType: 'multiple-choice',
  question: 'Which HTTP status code means "Not Found"?',
  correctAnswer: '404',
  studentAnswer: '403',
};

describe('AiGatewayService', () => {
  let service: AiGatewayService;
  let fetchMock: ReturnType<typeof vi.fn>;

  const build = async (config: Partial<AppConfigService> = {}): Promise<AiGatewayService> => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AiGatewayService,
        {
          provide: AppConfigService,
          useValue: { aiApiKey: 'test-api-key', aiModel: 'gemini-2.5-flash', ...config },
        },
      ],
    }).compile();
    return module.get(AiGatewayService);
  };

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('returns the generated explanation on a successful Gemini call', async () => {
    service = await build();
    fetchMock.mockResolvedValueOnce(ok(geminiText('404 means the resource was not found.')));

    const result = await service.explainItem(mcqRequest);

    expect(result).toEqual({
      succeeded: true,
      explanation: '404 means the resource was not found.',
    });
  });

  it('falls back without throwing when Gemini returns a non-2xx', async () => {
    service = await build();
    fetchMock.mockResolvedValueOnce(httpError(503, 'upstream down'));

    const result = await service.explainItem(mcqRequest);

    expect(result).toEqual({ succeeded: false, explanation: AI_GATEWAY_FALLBACK_EXPLANATION });
  });

  it('falls back without throwing on a network failure', async () => {
    service = await build();
    fetchMock.mockRejectedValueOnce(new Error('ECONNREFUSED'));

    const result = await service.explainItem(mcqRequest);

    expect(result).toEqual({ succeeded: false, explanation: AI_GATEWAY_FALLBACK_EXPLANATION });
  });

  it('falls back without throwing when the request aborts via AbortSignal.timeout', async () => {
    service = await build();
    // What `fetch()` actually rejects with once `AbortSignal.timeout(ms)` fires — a `TimeoutError`
    // DOMException, not a generic `Error` — exercising this exact shape, not just "some rejection".
    fetchMock.mockRejectedValueOnce(
      new DOMException('The operation was aborted due to timeout', 'TimeoutError'),
    );

    const result = await service.explainItem(mcqRequest);

    expect(result).toEqual({ succeeded: false, explanation: AI_GATEWAY_FALLBACK_EXPLANATION });
  });

  it('falls back without throwing on an empty Gemini response', async () => {
    service = await build();
    fetchMock.mockResolvedValueOnce(ok({ candidates: [] }));

    const result = await service.explainItem(mcqRequest);

    expect(result).toEqual({ succeeded: false, explanation: AI_GATEWAY_FALLBACK_EXPLANATION });
  });

  it('falls back without calling Gemini when AI_API_KEY is unset', async () => {
    service = await build({ aiApiKey: '' });

    const result = await service.explainItem(mcqRequest);

    expect(result).toEqual({ succeeded: false, explanation: AI_GATEWAY_FALLBACK_EXPLANATION });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends the configured model, the API key as a header (never a URL query param), and includes the item/answers in the prompt', async () => {
    service = await build();
    fetchMock.mockResolvedValueOnce(ok(geminiText('explanation')));

    await service.explainItem(mcqRequest);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
    );
    expect(init.method).toBe('POST');
    // Never in the URL — a query-string key risks landing in server/proxy access logs.
    expect(url).not.toContain('key=');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('test-api-key');

    const body = JSON.parse(init.body as string) as {
      contents: Array<{ parts: Array<{ text: string }> }>;
      generationConfig: { thinkingConfig?: { thinkingBudget?: number } };
    };
    const prompt = body.contents[0]?.parts[0]?.text ?? '';
    expect(prompt).toContain(mcqRequest.question);
    expect(prompt).toContain(mcqRequest.correctAnswer as string);
    expect(prompt).toContain(mcqRequest.studentAnswer);
  });

  it('disables Gemini 2.5\'s "thinking" mode, which otherwise spends the output budget on internal reasoning before any visible text', async () => {
    service = await build();
    fetchMock.mockResolvedValueOnce(ok(geminiText('explanation')));

    await service.explainItem(mcqRequest);

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(init.body as string) as {
      generationConfig: { thinkingConfig?: { thinkingBudget?: number } };
    };
    expect(body.generationConfig.thinkingConfig).toEqual({ thinkingBudget: 0 });
  });
});
