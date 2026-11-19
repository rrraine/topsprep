import { authHeader } from '@topsprep/ui/auth-token';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import { STUDENT_EXAM_GOAL_ENDPOINT } from '../app/constants/dashboard.constant';
import { API_BASE_URL } from './env';

/**
 * @description Records the student's Terms & Conditions acceptance on their account
 * (`POST /student/terms/accept`), so it holds on every device. Throws on failure — the Terms page
 * keeps the student there to retry rather than letting them skip it.
 */
export async function acceptTerms(): Promise<void> {
  const response = await authorizedFetch(`${API_BASE_URL}/student/terms/accept`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeader(),
  });

  if (!response.ok) {
    throw new Error(`Failed to record terms acceptance: ${response.status}`);
  }
}

/**
 * @description Persists the exam-date/goal-level pick from onboarding step 1/2 onto the
 * student's profile (`PATCH /student/profile/exam-goal`), backing the TOPCIT Countdown card.
 * `targetExamDate: null` records "haven't decided yet" explicitly. Callers should treat this as
 * best-effort — same posture as `practice-session-api.ts` — a failed save shouldn't block the
 * student from finishing onboarding, it just means the countdown stays empty until they revisit
 * their profile.
 */
export async function saveExamGoal(
  targetExamDate: string | null,
  goalCompetencyLevel: number,
): Promise<void> {
  const response = await authorizedFetch(`${API_BASE_URL}${STUDENT_EXAM_GOAL_ENDPOINT}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify({ targetExamDate, goalCompetencyLevel }),
  });

  if (!response.ok) {
    throw new Error(`Failed to save exam goal: ${response.status}`);
  }
}
