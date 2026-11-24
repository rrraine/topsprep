import { GEMINI_API_BASE_URL } from '../constants/ai-gateway.constant.js';
import { postJson, type AiProvider, type GenerateOptions } from './ai-provider.js';

interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
}

/** Gemini reports a spent *daily* quota with a "...PerDay..." quota id; retrying within the day
 *  cannot help, whereas a per-minute limit usually clears within seconds. */
const isGeminiDailyQuota = (body: string): boolean => /per\s*day/i.test(body);

/** Google Gemini `generateContent`, asked for a bare JSON body. */
export class GeminiProvider implements AiProvider {
  readonly name = 'gemini';

  constructor(
    private readonly apiKey: string,
    private readonly model: string,
  ) {}

  async generateJson(prompt: string, options: GenerateOptions): Promise<string | undefined> {
    const response = await postJson(
      `${GEMINI_API_BASE_URL}/models/${this.model}:generateContent`,
      {
        method: 'POST',
        // The key header, not `?key=` in the URL — Gemini supports both, but a query-string key
        // risks landing in server/proxy access logs; the header form never does.
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': this.apiKey },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            maxOutputTokens: options.maxOutputTokens,
            temperature: options.temperature,
            responseMimeType: 'application/json',
            // Gemini 2.5's "thinking" mode spends part of maxOutputTokens on internal reasoning
            // before any visible text — not needed for a short, direct response like this, and it
            // was eating nearly the whole budget (finishReason: MAX_TOKENS after a handful of
            // visible words). Disabling it keeps the full budget for the actual answer.
            thinkingConfig: { thinkingBudget: 0 },
          },
        }),
      },
      options.timeoutMs,
      isGeminiDailyQuota,
    );
    const body = (await response.json()) as GeminiResponse;
    return body.candidates?.[0]?.content?.parts?.[0]?.text;
  }
}
