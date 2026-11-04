import type { ContentBankStatus } from '@topsprep/types';

/** Plain-language status names, shared by the API's messages and notifications. */
export const CONTENT_BANK_STATUS_LABEL: Record<ContentBankStatus, string> = {
  published: 'Published',
  draft: 'Draft',
  'under-review': 'Under review',
};

export interface StatusMoves {
  allowed: ContentBankStatus[];
  /** Why an expected move isn't offered, shown in the View modal. `null` when nothing to explain. */
  note: string | null;
}

/**
 * @description Which status moves an admin may make on an item:
 * - Draft → Under review (send for review).
 * - Under review → Draft (send back), or → Published, which is an approval — the only way any
 *   draft, AI-drafted ones included, goes live (design rule #3). Approval is gated by role (the
 *   `ADMIN_REVIEWER` role approves, not a same-person check against who submitted it) — that role
 *   split isn't wired to any route yet, so every `ADMIN` can approve for now.
 * - Published items can't move back: students may already have answered them.
 * @param status - The item's current status.
 */
export function statusMovesFor(status: ContentBankStatus): StatusMoves {
  switch (status) {
    case 'published':
      return {
        allowed: [],
        note: "Published questions can't be moved back to Draft or Under review, because students may already have answered them.",
      };
    case 'draft':
      return {
        allowed: ['under-review'],
        note: 'To publish, send it for review first.',
      };
    case 'under-review':
      return { allowed: ['draft', 'published'], note: null };
  }
}

export interface DeleteUsage {
  /** Student answers recorded against the item. */
  responses: number;
  /** Mock Exam papers the item was assembled into. */
  mockExamUses: number;
}

/**
 * @description Why an item can't be deleted, or `null` when it can. Drafts are never in student
 * hands, so they can always go. A published item can only go while nothing references it: student
 * answers are the canonical record behind their mastery estimates, and Mock Exam papers must keep
 * every question they were built from (the database enforces both with `Restrict`).
 * @param status - The item's current status.
 * @param usage - How many answers and Mock Exam papers reference it (published items only).
 */
export function deleteBlockedReason(status: ContentBankStatus, usage: DeleteUsage): string | null {
  if (status !== 'published') return null;
  if (usage.responses > 0) {
    return "Students have already answered this question, so it can't be deleted. Their answers are part of their progress history.";
  }
  if (usage.mockExamUses > 0) {
    return "This question is part of a Mock Exam paper, so it can't be deleted.";
  }
  return null;
}
