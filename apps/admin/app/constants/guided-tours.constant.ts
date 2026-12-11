import type { PbGuidedTourStep } from '@topsprep/ui';
import type { AdminAppRole } from './role-access.constant';

/** The Admin screens with a guided tour — also the `useGuidedTour` key for each. */
export type AdminTourId = 'dashboard' | 'content-bank' | 'review-queue' | 'user-management';

/**
 * @description Per-screen guided tour copy for the Admin app, same pattern as the Student app's
 * `GUIDED_TOURS`: each step's `targetId` must exist as an `id` on that screen while the tour is
 * open. Admin reviewers see a trimmed Dashboard and can't publish, delete or manage users, so
 * their steps leave those out rather than pointing at something that isn't there.
 * @param tour - The screen.
 * @param role - Who's signed in.
 */
export function adminGuidedTour(tour: AdminTourId, role: AdminAppRole): PbGuidedTourStep[] {
  const isAdmin = role === 'admin';
  switch (tour) {
    case 'dashboard':
      return [
        {
          targetId: 'ad-summary',
          title: 'At a glance',
          body: isAdmin
            ? 'Students on Pebble, questions in the bank, and how many are waiting for review.'
            : 'Questions in the bank and how many are waiting for review.',
        },
        ...(isAdmin
          ? [
              {
                targetId: 'ad-growth',
                title: 'Growth and study sessions',
                body: 'New students over the last 6 months, and how many study sessions ran this week.',
              },
            ]
          : []),
        {
          targetId: 'ad-mastery',
          title: 'Student strengths & weaknesses',
          body: 'Where students are strong or struggling, by module. Good topics to write more questions for.',
        },
        {
          targetId: 'ad-content',
          title: 'Content distribution',
          body: 'How many questions each topic area has. Manage opens the Content Bank.',
        },
        {
          targetId: 'ad-activity',
          title: 'Recent activity',
          body: isAdmin
            ? 'The latest changes across Pebble, newest first.'
            : 'The latest question bank changes, newest first.',
        },
      ];
    case 'content-bank':
      return [
        {
          targetId: 'cb-search',
          title: 'Search',
          body: 'Find a question by its text or topic.',
        },
        {
          targetId: 'cb-filter',
          title: 'Filter',
          body: 'Show only some topics, question types or statuses.',
        },
        {
          targetId: 'cb-add',
          title: 'Add a question',
          body: isAdmin
            ? 'Write one question: its syllabus topic, type, answer key, and any code or image it refers to as [Context]. Use the "?" inside for a walkthrough.'
            : 'Write one question as a Draft or Under review: someone else approves it. Use the "?" inside for a walkthrough.',
        },
        {
          targetId: 'cb-import',
          title: 'Import CSV',
          body: 'Add many questions at once. The window has a template showing every column.',
        },
        {
          targetId: 'cb-table',
          title: 'The question bank',
          body: isAdmin
            ? 'Open a question to see its answer key, move it between Draft, Under review and Published, or delete it.'
            : 'Open a question to see its answer key. Approving and rejecting happen in the Review queue.',
        },
      ];
    case 'review-queue':
      return [
        {
          targetId: 'rq-tabs',
          title: 'Queue lists',
          body: 'To review: other people’s questions waiting for you. My questions: yours, in any status. Rejected: sent back with a reason. Activity: this week’s numbers and history.',
        },
        {
          targetId: 'rq-list',
          title: 'Review a question',
          body: 'Open one to approve and publish it, reject it with a reason, edit it, or send it for review. Previous and Next step through the list. Nobody approves their own question or their own edit.',
        },
      ];
    case 'user-management':
      return [
        {
          targetId: 'um-stats',
          title: 'Students at a glance',
          body: 'How many students are on Pebble, and how many studied in the last 48 hours.',
        },
        {
          targetId: 'um-tools',
          title: 'Find a student',
          body: 'Search by name or email, filter the list, or choose which columns to show.',
        },
        {
          targetId: 'um-add',
          title: 'Add User',
          body: 'Create a student, Administrator or Admin reviewer account.',
        },
        {
          targetId: 'um-table',
          title: 'Students',
          body: 'Open a student to see their profile and progress.',
        },
      ];
  }
}
