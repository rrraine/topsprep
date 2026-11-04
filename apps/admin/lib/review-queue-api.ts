import type {
  CreateContentBankItemInput,
  QuestionBankActivityPage,
  QuestionBankActivityQuery,
  QuestionBankActivitySummary,
  ReviewPerson,
  ReviewQueueListResponse,
  ReviewQueueView,
} from '@topsprep/types';
import {
  mockActivityPeople,
  mockApprove,
  mockFetchActivity,
  mockFetchActivitySummary,
  mockFetchReviewQueue,
  mockReject,
  mockSubmit,
  mockUpdate,
} from './mocks/review-queue.mock';

/**
 * True while the Review queue runs on sample data (`mocks/review-queue.mock.ts`). The page shows a
 * notice while it is. Each function below names the endpoint it will call once the backend ships;
 * replace its body with an `authorizedFetch` call (see `content-bank-api.ts`) and the UI keeps
 * working unchanged.
 */
export const REVIEW_QUEUE_USES_SAMPLE_DATA = true;

/** `GET /admin/review-queue?view=` — one of the queue's lists, plus every list's count. */
export function fetchReviewQueue(view: ReviewQueueView): Promise<ReviewQueueListResponse> {
  return mockFetchReviewQueue(view);
}

/** `POST /admin/review-queue/:id/approve` — Under review → Published. */
export function approveReviewItem(id: string): Promise<void> {
  return mockApprove(id);
}

/** `POST /admin/review-queue/:id/reject` `{ reason }` — Under review → Rejected; the author is
 *  notified with the reason. */
export function rejectReviewItem(id: string, reason: string): Promise<void> {
  return mockReject(id, reason);
}

/** `POST /admin/review-queue/:id/submit` — Draft or Rejected → Under review. */
export function submitReviewItem(id: string): Promise<void> {
  return mockSubmit(id);
}

/** `PUT /admin/review-queue/:id` — new content; the editor becomes the question's last editor and
 *  so can't approve it. */
export function updateReviewItem(id: string, input: CreateContentBankItemInput): Promise<void> {
  return mockUpdate(id, input);
}

/** `GET /admin/question-bank/activity/summary` — this week's numbers (Mon–Sun, Asia/Manila). */
export function fetchActivitySummary(): Promise<QuestionBankActivitySummary> {
  return mockFetchActivitySummary();
}

/** `GET /admin/question-bank/activity` — the full history, newest first, a page at a time. */
export function fetchActivity(query: QuestionBankActivityQuery): Promise<QuestionBankActivityPage> {
  return mockFetchActivity(query);
}

/** `GET /admin/question-bank/activity/people` — admins and reviewers, for the person filter. */
export async function fetchActivityPeople(): Promise<ReviewPerson[]> {
  return mockActivityPeople();
}
