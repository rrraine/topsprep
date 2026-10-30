import type { DiagnosticBaselineResult, StudentPracticeItem } from '@topsprep/types';
import { authHeader } from '@topsprep/ui/auth-token';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import { DIAGNOSTIC_ITEMS_ENDPOINT } from '../app/constants/practice.constant';
import { PRACTICE_SESSIONS_ENDPOINT } from '../app/constants/study-plan.constant';
import { API_BASE_URL } from './env';

/** @description A stratified MCQ sample for the Diagnostic Placement Assessment
 *  (`GET /student/practice/diagnostic-items`), answer keys stripped. May return fewer items than
 *  the backend's target count — even an empty array — if the content bank doesn't have enough
 *  real MCQ content seeded yet; callers must handle that as an empty state, not an error. */
export async function fetchDiagnosticItems(signal?: AbortSignal): Promise<StudentPracticeItem[]> {
  const response = await authorizedFetch(`${API_BASE_URL}${DIAGNOSTIC_ITEMS_ENDPOINT}`, {
    credentials: 'include',
    headers: { ...authHeader() },
    signal,
  });
  if (!response.ok) throw new Error(`Failed to fetch diagnostic items: ${response.status}`);
  return (await response.json()) as StudentPracticeItem[];
}

/**
 * @description Submits the Diagnostic's answers (`POST .../diagnostic-responses`) — the Initial
 * Knowledge Graph Calculation. Each entry is the item id plus the student's picked option id;
 * correctness is resolved server-side against the real answer key, never sent from here.
 */
export async function submitDiagnosticResponses(
  sessionId: string,
  responses: Array<{ itemId: string; optionId: string }>,
): Promise<DiagnosticBaselineResult> {
  const response = await authorizedFetch(
    `${API_BASE_URL}${PRACTICE_SESSIONS_ENDPOINT}/${sessionId}/diagnostic-responses`,
    {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...authHeader() },
      body: JSON.stringify({ responses }),
    },
  );
  if (!response.ok) {
    throw new Error(`Failed to submit diagnostic responses: ${response.status}`);
  }
  return (await response.json()) as DiagnosticBaselineResult;
}
