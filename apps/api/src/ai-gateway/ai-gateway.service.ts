import { Injectable, Logger } from '@nestjs/common';
import type { ExplanationRequest, ExplanationResult } from '@topsprep/types';
import { AppConfigService } from '../config/app-config.service.js';
import {
  AI_GATEWAY_FALLBACK_EXPLANATION,
  AI_GATEWAY_MAX_OUTPUT_TOKENS,
  AI_GATEWAY_TIMEOUT_MS,
  GEMINI_API_BASE_URL,
} from './constants/ai-gateway.constant.js';

interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
}

/**
 * @description The only path from this backend to the external AI API (design rule #6,
 * ARCHITECTURE.md §4) — every AI-backed feature (per-item explanations today; item drafts, Mock
 * Exam reports, and roadmap generation as those land) calls through here, never Gemini directly.
 *
 * Per SP1-86 AC #3, a slow/failed Gemini call must not block the caller's item-feedback flow:
 * `explainItem` never throws on an upstream failure — it always resolves, with `succeeded: false`
 * and a static fallback string standing in for the explanation.
 *
 * Per SP1-86 AC #5 / design rule #2, the prompt is built only from this app's own authored item
 * (`request.question` / `request.correctAnswer`) and the student's own answer — never from
 * externally-sourced TOPCIT exam material.
 */
@Injectable()
export class AiGatewayService {
  private readonly logger = new Logger(AiGatewayService.name);
  private readonly apiKey: string;
  private readonly model: string;

  constructor(appConfig: AppConfigService) {
    this.apiKey = appConfig.aiApiKey;
    this.model = appConfig.aiModel;
  }

  /**
   * @description Generates a short explanation of why `request.correctAnswer` (or the item's
   * model answer, for open-ended types) is right, given the student's own `studentAnswer`.
   * Never throws — a missing API key, timeout, or upstream error all fall back to a static
   * message so a slow AI API never blocks the rest of the item-feedback response.
   */
  async explainItem(request: ExplanationRequest): Promise<ExplanationResult> {
    if (!this.apiKey) {
      this.logger.warn('AI_API_KEY is not set — returning fallback explanation');
      return { succeeded: false, explanation: AI_GATEWAY_FALLBACK_EXPLANATION };
    }

    try {
      const text = (await this.generateContent(this.buildPrompt(request)))?.trim();
      if (!text) throw new Error('Gemini returned an empty response');
      return { succeeded: true, explanation: text };
    } catch (error) {
      this.logger.warn(`Explanation generation failed: ${(error as Error).message}`);
      return { succeeded: false, explanation: AI_GATEWAY_FALLBACK_EXPLANATION };
    }
  }

  private buildPrompt(request: ExplanationRequest): string {
    const lines = [
      'You are a tutor helping a Filipino BSIT/BSCS student prepare for the TOPCIT certification exam.',
      'Using only the item and answers below, explain in 2-4 short sentences why the correct answer ' +
        "is right and, if useful, why the student's answer was off.",
      'This item was originally authored against the TOPCIT syllabus, not sourced from a real exam — ' +
        'do not reference or assume knowledge of any real TOPCIT exam question.',
      '',
      `Question: ${request.question}`,
    ];
    if (request.correctAnswer) lines.push(`Correct answer: ${request.correctAnswer}`);
    lines.push(`Student's answer: ${request.studentAnswer}`);
    return lines.join('\n');
  }

  private async generateContent(prompt: string): Promise<string | undefined> {
    const url = `${GEMINI_API_BASE_URL}/models/${this.model}:generateContent`;
    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        // The key header, not `?key=` in the URL — Gemini supports both, but a query-string key
        // risks landing in server/proxy access logs; the header form never does.
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': this.apiKey },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            maxOutputTokens: AI_GATEWAY_MAX_OUTPUT_TOKENS,
            temperature: 0.3,
            // Gemini 2.5's "thinking" mode spends part of maxOutputTokens on internal reasoning
            // before any visible text — for a short, direct explanation like this, that reasoning
            // isn't needed and was eating nearly the whole budget (finishReason: MAX_TOKENS after
            // a handful of visible words). Disabling it keeps the full budget for the answer.
            thinkingConfig: { thinkingBudget: 0 },
          },
        }),
        signal: AbortSignal.timeout(AI_GATEWAY_TIMEOUT_MS),
      });
    } catch (error) {
      throw new Error(`Could not reach the AI API: ${(error as Error).message}`);
    }

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new Error(
        `AI API returned ${response.status}` + (detail ? `: ${detail.slice(0, 200)}` : ''),
      );
    }

    const body = (await response.json()) as GeminiResponse;
    return body.candidates?.[0]?.content?.parts?.[0]?.text;
  }
}
