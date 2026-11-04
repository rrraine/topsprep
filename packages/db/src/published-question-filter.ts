import type { Prisma } from '../generated/prisma/client.js';

/** Matches a `Question` that has a `QuestionItem` row — i.e. is the real, admin-approved/
 *  published bank item, safe to serve to students/graders/Mock Exam/routing. Every read of
 *  `Question` that must never surface draft/rejected content (content-bank's design rule #3)
 *  spreads this into its `where` (or the nested relation's `where`, for a Topic-rooted query) —
 *  do not hand-roll an equivalent `questionItem: { isNot: null }` check inline. */
export const PUBLISHED_QUESTION_FILTER: Prisma.QuestionWhereInput = {
  questionItem: { isNot: null },
};
