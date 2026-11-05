import type { SessionResult, SessionResultItemDetail } from '@topsprep/types';
import { authHeader } from '@topsprep/ui/auth-token';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import { PRACTICE_SESSIONS_ENDPOINT } from '../app/constants/study-plan.constant';
import { API_BASE_URL } from './env';

/**
 * @description Fetches the Results page's data for a completed Study Area/Zen/Targeted session
 * (`GET /student/practice/sessions/:id/results`). Mock Exam has its own result endpoint/page —
 * this throws on any other mode, matching the backend's own guard.
 */
export async function fetchSessionResult(sessionId: string): Promise<SessionResult> {
  const response = await authorizedFetch(
    `${API_BASE_URL}${PRACTICE_SESSIONS_ENDPOINT}/${sessionId}/results`,
    {
      credentials: 'include',
      headers: { ...authHeader() },
    },
  );

  if (!response.ok) {
    throw new Error(`Failed to fetch session results: ${response.status}`);
  }

  return (await response.json()) as SessionResult;
}

/**
 * @description Fetches the read-only question view's detail payload for one question
 * (`GET /student/practice/sessions/:id/results/:index`) — the live session's own shape
 * (`StudentPracticeItem`/`PracticeResponseResult`), reused with `toPracticeQuestion`/
 * `applyGradedResult` to re-reveal it, same as `fetchSessionResult`'s Mock Exam caveat above.
 */
export async function fetchSessionResultItemDetail(
  sessionId: string,
  index: number,
): Promise<SessionResultItemDetail> {
  const response = await authorizedFetch(
    `${API_BASE_URL}${PRACTICE_SESSIONS_ENDPOINT}/${sessionId}/results/${index}`,
    {
      credentials: 'include',
      headers: { ...authHeader() },
    },
  );

  if (!response.ok) {
    throw new Error(`Failed to fetch question detail: ${response.status}`);
  }

  return (await response.json()) as SessionResultItemDetail;
}
