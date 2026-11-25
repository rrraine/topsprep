import type { SimulationExamOption } from '@topsprep/types';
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
