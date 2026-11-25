import type {
  OpenSimulationSession,
  OpenSimulationSessionResult,
  SimulationExamOption,
} from '@topsprep/types';
import { readApiErrorMessage } from '@topsprep/ui/api-error';
import { authHeader } from '@topsprep/ui/auth-token';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import { API_BASE_URL } from './env';

const SIMULATION_EXAMS_ENDPOINT = '/student/simulation-exams';

/** @description `GET /student/simulation-exams` — the exams a student can start (usually 0 or 1). */
export async function fetchSimulationExams(signal?: AbortSignal): Promise<SimulationExamOption[]> {
  const response = await authorizedFetch(`${API_BASE_URL}${SIMULATION_EXAMS_ENDPOINT}`, {
    credentials: 'include',
    headers: { ...authHeader() },
    signal,
  });
  if (!response.ok) {
    throw new Error(await readApiErrorMessage(response, (res) => `Request failed: ${res.status}`));
  }
  return (await response.json()) as SimulationExamOption[];
}

/** @description `GET /student/simulation-exams/open` — the student's open attempt, or `null`. */
export async function fetchOpenSimulationSession(
  signal?: AbortSignal,
): Promise<OpenSimulationSession | null> {
  const response = await authorizedFetch(`${API_BASE_URL}${SIMULATION_EXAMS_ENDPOINT}/open`, {
    credentials: 'include',
    headers: { ...authHeader() },
    signal,
  });
  if (!response.ok) {
    throw new Error(await readApiErrorMessage(response, (res) => `Request failed: ${res.status}`));
  }
  return ((await response.json()) as OpenSimulationSessionResult).session;
}

/** @description `POST /student/practice/sessions/:id/abandon` — "Start over": drops the attempt. */
export async function abandonSimulationSession(sessionId: string): Promise<void> {
  const response = await authorizedFetch(
    `${API_BASE_URL}/student/practice/sessions/${sessionId}/abandon`,
    { method: 'POST', credentials: 'include', headers: { ...authHeader() } },
  );
  if (!response.ok) {
    throw new Error(await readApiErrorMessage(response, (res) => `Request failed: ${res.status}`));
  }
}
