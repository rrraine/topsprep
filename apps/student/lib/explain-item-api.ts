import type { ExplanationRequest, ExplanationResult } from '@topsprep/types';
import { authHeader } from '@topsprep/ui/auth-token';
import { API_BASE_URL } from './env';

export const EXPLAIN_ITEM_ENDPOINT = '/student/practice/explain-item';

/**
 * @description Calls the AI Gateway (SP1-86, via the Student API's `explain-item` endpoint) for
 * a short, personalized explanation of why an item's correct answer is right, given the
 * student's own answer. `AiGatewayService.explainItem` never throws for "the AI didn't answer" —
 * a timeout/upstream failure still resolves with `succeeded: false` and a friendly fallback
 * string, so callers only need a loading state, not a separate error state for that case. This
 * still throws on a genuine network/auth failure (non-OK response), same as the app's other real
 * API calls.
 */
export async function explainItem(request: ExplanationRequest): Promise<ExplanationResult> {
  const response = await fetch(`${API_BASE_URL}${EXPLAIN_ITEM_ENDPOINT}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch item explanation: ${response.status}`);
  }

  return (await response.json()) as ExplanationResult;
}
