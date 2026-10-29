import type { SessionResult } from '@topsprep/types';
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
