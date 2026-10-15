import { authHeader } from '@topsprep/ui/auth-token';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import { STUDENT_EXAM_GOAL_ENDPOINT } from '../app/constants/dashboard.constant';
import { API_BASE_URL } from './env';

/**
 * @description Persists the exam-date/goal-level pick from onboarding step 1/2 onto the
 * student's profile (`PATCH /student/profile/exam-goal`), backing the TOPCIT Countdown card.
 * `targetExamDate: null` records "haven't decided yet" explicitly. Onboarding waits for this save
 * before navigating so its selected date is persisted and available to the dashboard countdown.
 */
export async function saveExamGoal(
  targetExamDate: string | null,
  goalLevel: number,
): Promise<void> {
  const response = await authorizedFetch(`${API_BASE_URL}${STUDENT_EXAM_GOAL_ENDPOINT}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify({ targetExamDate, goalLevel }),
  });

  if (!response.ok) {
    throw new Error(`Failed to save exam goal: ${response.status}`);
  }
}
