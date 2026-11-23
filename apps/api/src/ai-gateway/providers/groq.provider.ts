import { GROQ_API_BASE_URL } from '../constants/ai-gateway.constant.js';
import { postJson, type AiProvider, type GenerateOptions } from './ai-provider.js';

interface GroqResponse {
  choices?: Array<{ message?: { content?: string | null } }>;
}

/** Groq names the limit it hit in the 429 body: "...(RPD)" / "...(TPD)" are daily limits, while
 *  "(RPM)" / "(TPM)" clear within a minute. */
const isGroqDailyQuota = (body: string): boolean => /\((?:RPD|TPD)\)|per\s*day/i.test(body);

/** `openai/gpt-oss-*` models "think" before answering, and those reasoning tokens count against
 *  the output limit — so they get a low reasoning effort (this is a short, direct grading task) and
 *  extra headroom, or a long think could cut the JSON off. */
const isReasoningModel = (model: string): boolean => model.startsWith('openai/gpt-oss');
const REASONING_HEADROOM_TOKENS = 1_024;

/**
 * Groq's OpenAI-compatible chat completions, in JSON mode. (JSON mode needs the word "JSON" in the
 * prompt — the grading prompts already say "Return valid JSON only".)
 */
export class GroqProvider implements AiProvider {
  readonly name = 'groq';

  constructor(
    private readonly apiKey: string,
    private readonly model: string,
  ) {}

  async generateJson(prompt: string, options: GenerateOptions): Promise<string | undefined> {
    const response = await postJson(
      `${GROQ_API_BASE_URL}/chat/completions`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.apiKey}` },
        body: JSON.stringify({
          model: this.model,
          messages: [{ role: 'user', content: prompt }],
          temperature: options.temperature,
          max_completion_tokens:
            options.maxOutputTokens +
            (isReasoningModel(this.model) ? REASONING_HEADROOM_TOKENS : 0),
          ...(isReasoningModel(this.model) ? { reasoning_effort: 'low' } : {}),
          response_format: { type: 'json_object' },
        }),
      },
      options.timeoutMs,
      isGroqDailyQuota,
    );
    const body = (await response.json()) as GroqResponse;
    return body.choices?.[0]?.message?.content ?? undefined;
  }
}
