import type { QuestionBankActivityKind, ReviewQueueStatus, ReviewQueueView } from '@topsprep/types';

/** The page's tabs: the three queue lists, then the activity summary and history. */
export type ReviewQueueTabId = ReviewQueueView | 'activity';

export const REVIEW_QUEUE_TABS: {
  id: ReviewQueueTabId;
  label: string;
  /** Shown above the list. */
  hint: string;
  /** Shown when the list is empty. */
  empty: string;
}[] = [
  {
    id: 'to-review',
    label: 'To review',
    hint: 'Questions waiting for someone other than their author. Oldest first.',
    empty: 'Nothing is waiting for review. New submissions will show up here.',
  },
  {
    id: 'mine',
    label: 'My questions',
    hint: "Questions you wrote that aren't live yet, including any sent back to you.",
    empty: "You don't have any questions in review.",
  },
  {
    id: 'rejected',
    label: 'Rejected',
    hint: 'Questions sent back with a reason, waiting for their author to fix them.',
    empty: 'No rejected questions.',
  },
  {
    id: 'activity',
    label: 'Activity',
    hint: '',
    empty: '',
  },
];

export const REVIEW_STATUS_META: Record<
  ReviewQueueStatus,
  { label: string; tone: 'neutral' | 'ink' | 'weak' }
> = {
  draft: { label: 'Draft', tone: 'neutral' },
  'under-review': { label: 'Under review', tone: 'ink' },
  rejected: { label: 'Rejected', tone: 'weak' },
};

/**
 * How each activity is written. `verb` reads after the person's name ("Carla Santos approved");
 * `summary` labels its count in the weekly summary.
 */
export const ACTIVITY_KIND_META: Record<
  QuestionBankActivityKind,
  { verb: string; summary: string; filter: string }
> = {
  added: { verb: 'added', summary: 'Added', filter: 'Added' },
  imported: { verb: 'imported', summary: 'Imported', filter: 'Imported' },
  edited: { verb: 'edited', summary: 'Edited', filter: 'Edited' },
  submitted: { verb: 'sent for review', summary: 'Sent for review', filter: 'Sent for review' },
  approved: { verb: 'approved', summary: 'Approved', filter: 'Approved' },
  rejected: { verb: 'rejected', summary: 'Rejected', filter: 'Rejected' },
  'moved-to-draft': {
    verb: 'moved back to draft',
    summary: 'Back to draft',
    filter: 'Back to draft',
  },
  deleted: { verb: 'deleted', summary: 'Deleted', filter: 'Deleted' },
};

/** Weekly summary tiles, in reading order. */
export const ACTIVITY_SUMMARY_KINDS: QuestionBankActivityKind[] = [
  'added',
  'imported',
  'submitted',
  'approved',
  'rejected',
  'edited',
  'deleted',
];

/** History events loaded per "Show more". */
export const ACTIVITY_PAGE_SIZE = 10;
