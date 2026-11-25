import type { PracticeConfig } from '@topsprep/types';
import { authHeader } from '@topsprep/ui/auth-token';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import { PRACTICE_SESSIONS_ENDPOINT } from '../app/constants/study-plan.constant';
import { API_BASE_URL } from './env';

export type PracticeSessionMode = 'ZEN' | 'MOCK_EXAM' | 'TARGETED';

/** Thrown when `POST /student/practice/sessions` is rejected; `serverMessage` is the API's own
 *  message (e.g. "No practical questions are available yet"), when it sent one. */
export class StartPracticeSessionError extends Error {
  constructor(
    readonly status: number,
    readonly serverMessage: string | null,
  ) {
    super(`Failed to start practice session: ${status}`);
    this.name = 'StartPracticeSessionError';
  }
}

export interface StartedPracticeSession {
  id: string;
  startedAt: string;
}

/**
 * @description Starts a practice session for the current student — the write side of the Study
 * Streak feature (`POST /student/practice/sessions`). Callers should treat this as best-effort:
 * a failed request shouldn't block the student from starting to study, it just means this
 * attempt won't count toward the streak. `config` is TARGETED-only (the Library Practice setup's
 * `PracticeConfig`) — see `StartPracticeSessionDto` on the backend.
 */
export async function startPracticeSession(
  mode: PracticeSessionMode,
  config?: PracticeConfig,
): Promise<StartedPracticeSession> {
  const response = await authorizedFetch(`${API_BASE_URL}${PRACTICE_SESSIONS_ENDPOINT}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify({ mode, ...(config ? { config } : {}) }),
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { message?: unknown } | null;
    throw new StartPracticeSessionError(
      response.status,
      typeof body?.message === 'string' ? body.message : null,
    );
  }

  return (await response.json()) as StartedPracticeSession;
}

/**
 * @description Marks a practice session completed (`POST /student/practice/sessions/:id/complete`)
 * — the moment that counts toward the Study Streak. Best-effort, same as `startPracticeSession`.
 * `viewedItemIds` are the items that actually became the current question at least once — Results'
 * max-points total is scoped to these (plus whatever was answered) instead of every item ever
 * prefetched into lookahead.
 */
export class CompletePracticeSessionError extends Error {
  constructor(readonly status: number) {
    super(`Failed to complete practice session: ${status}`);
    this.name = 'CompletePracticeSessionError';
  }
}

export async function completePracticeSession(
  sessionId: string,
  viewedItemIds: string[] = [],
): Promise<void> {
  const response = await authorizedFetch(
    `${API_BASE_URL}${PRACTICE_SESSIONS_ENDPOINT}/${sessionId}/complete`,
    {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...authHeader() },
      body: JSON.stringify({ viewedItemIds }),
    },
  );

  if (!response.ok) {
    throw new CompletePracticeSessionError(response.status);
  }
}

/**
 * @description Same request as `completePracticeSession`, but for firing from a `pagehide`
 * listener (tab close, hard refresh, browser back) rather than a React event handler. Uses
 * `keepalive: true` so the request can outlive page teardown, instead of `navigator.sendBeacon`
 * — `sendBeacon` can't carry a custom `Authorization` header, and the backend only reads
 * `fromAuthHeaderAsBearerToken()`. Fire-and-forget: the caller can't await a meaningful response
 * once the page is unloading, so this never throws.
 */
export function completePracticeSessionOnUnload(
  sessionId: string,
  viewedItemIds: string[] = [],
): void {
  fetch(`${API_BASE_URL}${PRACTICE_SESSIONS_ENDPOINT}/${sessionId}/complete`, {
    method: 'POST',
    credentials: 'include',
    keepalive: true,
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify({ viewedItemIds }),
  }).catch(() => {
    // Best-effort — see completePracticeSession's own doc comment.
  });
}
