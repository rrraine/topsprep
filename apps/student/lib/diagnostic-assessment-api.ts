import { authHeader } from '@topsprep/ui/auth-token';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import type { DiagnosticBaselineResult, StudentPracticeItem } from '@topsprep/types';
import { PRACTICE_SESSIONS_ENDPOINT } from '../app/constants/study-plan.constant';
import { API_BASE_URL } from './env';

/**
 * @description The real item set for a Diagnostic Placement Assessment session
 * (`GET .../diagnostic-items`) — 15-25 MCQ items sampled across topics, answer keys already
 * stripped server-side.
 */
export async function fetchDiagnosticItems(sessionId: string): Promise<StudentPracticeItem[]> {
  const response = await authorizedFetch(
    `${API_BASE_URL}${PRACTICE_SESSIONS_ENDPOINT}/${sessionId}/diagnostic-items`,
    { credentials: 'include', headers: { ...authHeader() } },
  );

  if (!response.ok) {
    throw new Error(`Failed to fetch diagnostic items: ${response.status}`);
  }

  return (await response.json()) as StudentPracticeItem[];
}

export interface DiagnosticResponsePayload {
  itemId: string;
  selectedOptionId: string;
}

/**
 * @description Submits the student's diagnostic answers (`POST .../diagnostic-responses`) — the
 * server grades each against the real stored answer and returns the resulting per-topic mastery
 * baseline. This *is* the diagnostic session's completion; no separate complete call for it.
 */
export async function submitDiagnosticResponses(
  sessionId: string,
  responses: DiagnosticResponsePayload[],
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
