/** The only valid values for `Question.criticalThinkingScore`/
 *  `QuestionDraft.criticalThinkingScore` — admin-set per item, enforced by a DB CHECK constraint,
 *  matching `Pebble_Question_Bank.xlsx`'s own tiers. */
export const CRITICAL_THINKING_SCORE_TIERS = [40, 60, 80, 100] as const;
export const MIN_CRITICAL_THINKING_TOTAL_SCORE = 40;
export const MAX_CRITICAL_THINKING_TOTAL_SCORE = 100;
