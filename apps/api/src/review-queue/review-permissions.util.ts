import { ReviewStatus } from '@topsprep/db';
import type {
  ReviewActionPermission,
  ReviewQueueItem,
  ReviewQueueStatus,
  ReviewQueueView,
} from '@topsprep/types';
import { selfApprovalBlockedReason } from '../content-bank/index.js';

/** What the permission rules need to know about a question. */
export interface ReviewPermissionSubject {
  status: ReviewQueueStatus;
  submittedById: string | null;
  lastEditedById: string | null;
}

/**
 * @description The Review queue status of a `QuestionDraft`. Only a `REJECTED` row with a reason
 * counts as Rejected: rows saved before rejection reasons existed used `REJECTED` to mean Draft,
 * and stay Drafts.
 * @param status - The stored `QuestionDraft.status`.
 * @param rejectionReason - The stored `QuestionDraft.rejectionReason`.
 */
export function toReviewQueueStatus(
  status: ReviewStatus,
  rejectionReason: string | null,
): ReviewQueueStatus {
  if (status === ReviewStatus.PENDING) return 'under-review';
  if (status === ReviewStatus.REJECTED && rejectionReason) return 'rejected';
  return 'draft';
}

const allow: ReviewActionPermission = { allowed: true, reason: null };
const deny = (reason: string): ReviewActionPermission => ({ allowed: false, reason });

/**
 * @description What `viewerId` may do with a question in the Review queue, with the reason when
 * they can't — enforced by every write, and sent to the page so it only offers what will work.
 * - Approve: only under review, never by its author or its last editor.
 * - Reject: only under review, never by its author (they edit it instead).
 * - Edit: anyone (only unpublished questions are in the queue).
 * - Send for review: from Draft or Rejected, by its author — or by anyone when nobody is recorded
 *   as its author (AI-generated or added before authors were recorded).
 * @param subject - The question.
 * @param viewerId - Who is asking.
 */
export function reviewPermissionsFor(
  subject: ReviewPermissionSubject,
  viewerId: string,
): ReviewQueueItem['actions'] {
  const isAuthor = subject.submittedById === viewerId;
  const underReview = subject.status === 'under-review';
  const selfApproval = selfApprovalBlockedReason(subject, viewerId);
  return {
    approve: !underReview
      ? deny('Only questions under review can be approved.')
      : selfApproval
        ? deny(selfApproval)
        : allow,
    reject: !underReview
      ? deny('Only questions under review can be rejected.')
      : isAuthor
        ? deny("It's your own question: edit it instead, or ask someone else to review it.")
        : allow,
    edit: allow,
    submit: underReview
      ? deny('It is already under review.')
      : isAuthor || subject.submittedById === null
        ? allow
        : deny('Only its author can send it for review again.'),
  };
}

/**
 * @description Whether a question belongs in one of the queue's lists for `viewerId`:
 * To review is everyone else's questions under review; My questions is the viewer's own, in any
 * status; Rejected is every question sent back and still waiting for its author.
 */
export function isInReviewQueueView(
  view: ReviewQueueView,
  subject: ReviewPermissionSubject,
  viewerId: string,
): boolean {
  switch (view) {
    case 'to-review':
      return subject.status === 'under-review' && subject.submittedById !== viewerId;
    case 'mine':
      return subject.submittedById === viewerId;
    case 'rejected':
      return subject.status === 'rejected';
  }
}
