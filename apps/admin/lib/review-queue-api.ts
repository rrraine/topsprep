import type {
  CreateContentBankItemInput,
  QuestionBankActivityPage,
  QuestionBankActivityQuery,
  QuestionBankActivitySummary,
  ReviewPerson,
  ReviewQueueListResponse,
  ReviewQueueView,
} from '@topsprep/types';
import { authHeader } from '@topsprep/ui/auth-token';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import { API_BASE_URL } from './env';

const REVIEW_QUEUE_ENDPOINT = '/admin/review-queue';
const ACTIVITY_ENDPOINT = '/admin/question-bank/activity';

/**
 * @description Throws for a non-OK response with the server's own reason when it sent one (e.g.
 * "You submitted this question, so someone else has to approve it."), so the page can show it.
 * A validation error's `message` is a list; the first entry is used.
 */
async function throwUnlessOk(response: Response, fallback: string): Promise<void> {
  if (response.ok) return;
  let message = fallback;
  try {
    const body = (await response.json()) as { message?: unknown };
    const raw = Array.isArray(body.message) ? body.message[0] : body.message;
    if (typeof raw === 'string' && raw.trim()) message = raw;
  } catch {
    // Not JSON: keep the fallback.
  }
  throw new Error(message);
}

async function getJson<T>(path: string, fallback: string): Promise<T> {
  const response = await authorizedFetch(`${API_BASE_URL}${path}`, {
    credentials: 'include',
    headers: { ...authHeader() },
  });
  await throwUnlessOk(response, fallback);
  return (await response.json()) as T;
}

async function send(
  method: 'POST' | 'PUT',
  path: string,
  fallback: string,
  body?: unknown,
): Promise<void> {
  const response = await authorizedFetch(`${API_BASE_URL}${path}`, {
    method,
    credentials: 'include',
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...authHeader(),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  await throwUnlessOk(response, fallback);
}

const itemPath = (id: string): string => `${REVIEW_QUEUE_ENDPOINT}/${encodeURIComponent(id)}`;

/** `GET /admin/review-queue?view=` — one of the queue's lists, plus every list's count. */
export function fetchReviewQueue(view: ReviewQueueView): Promise<ReviewQueueListResponse> {
  return getJson(
    `${REVIEW_QUEUE_ENDPOINT}?${new URLSearchParams({ view }).toString()}`,
    "Couldn't load the review queue.",
  );
}

/** `POST /admin/review-queue/:id/approve` — Under review → Published. */
export function approveReviewItem(id: string): Promise<void> {
  return send('POST', `${itemPath(id)}/approve`, "Couldn't approve this question.");
}

/** `POST /admin/review-queue/:id/reject` `{ reason }` — Under review → Rejected; the author sees
 *  the reason. */
export function rejectReviewItem(id: string, reason: string): Promise<void> {
  return send('POST', `${itemPath(id)}/reject`, "Couldn't reject this question.", { reason });
}

/** `POST /admin/review-queue/:id/submit` — Draft or Rejected → Under review. */
export function submitReviewItem(id: string): Promise<void> {
  return send('POST', `${itemPath(id)}/submit`, "Couldn't send this question for review.");
}

/** `PUT /admin/review-queue/:id` — new content; the editor becomes the question's last editor and
 *  so can't approve it. */
export function updateReviewItem(id: string, input: CreateContentBankItemInput): Promise<void> {
  return send('PUT', itemPath(id), "Couldn't save your changes.", input);
}

/** `GET /admin/question-bank/activity/summary` — this week's numbers (Mon–Sun, Asia/Manila). */
export function fetchActivitySummary(): Promise<QuestionBankActivitySummary> {
  return getJson(`${ACTIVITY_ENDPOINT}/summary`, "Couldn't load this week's activity.");
}

/** `GET /admin/question-bank/activity` — the full history, newest first, a page at a time. */
export function fetchActivity(query: QuestionBankActivityQuery): Promise<QuestionBankActivityPage> {
  const params = new URLSearchParams();
  if (query.kind) params.set('kind', query.kind);
  if (query.actorId) params.set('actorId', query.actorId);
  if (query.mine) params.set('mine', 'true');
  if (query.cursor) params.set('cursor', query.cursor);
  if (query.limit) params.set('limit', String(query.limit));
  const search = params.toString();
  return getJson(
    `${ACTIVITY_ENDPOINT}${search ? `?${search}` : ''}`,
    "Couldn't load the activity history.",
  );
}

/** `GET /admin/question-bank/activity/people` — admins and reviewers, for the person filter. */
export function fetchActivityPeople(): Promise<ReviewPerson[]> {
  return getJson(`${ACTIVITY_ENDPOINT}/people`, "Couldn't load the list of people.");
}
