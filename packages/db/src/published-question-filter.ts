import type { Prisma } from '../generated/prisma/client.js';

/** Matches a `Question` that has a `QuestionItem` row — i.e. is the real, admin-approved/
 *  published bank item, safe to serve to students/graders/Mock Exam/routing. Every read of
 *  `Question` that must never surface draft/rejected content (content-bank's design rule #3)
 *  spreads this into its `where` (or the nested relation's `where`, for a Topic-rooted query) —
 *  do not hand-roll an equivalent `questionItem: { isNot: null }` check inline. */
export const PUBLISHED_QUESTION_FILTER: Prisma.QuestionWhereInput = {
  questionItem: { isNot: null },
};

/** `PUBLISHED_QUESTION_FILTER` minus the questions on the fixed TOPCIT Simulation Exam paper
 *  (`Question.simulationExamItem` present). Every read that builds a practice pool, a topic or
 *  bank count, or a Mock Exam candidate list spreads this, so simulation questions never leak
 *  into any other surface. Id-based reads (`getStudentItems`/`getGradableItems`) and the admin
 *  views keep `PUBLISHED_QUESTION_FILTER` so the simulation engine can still serve/grade them
 *  and admins can still review them. */
export const POOL_QUESTION_FILTER: Prisma.QuestionWhereInput = {
  ...PUBLISHED_QUESTION_FILTER,
  simulationExamItem: { is: null },
};
