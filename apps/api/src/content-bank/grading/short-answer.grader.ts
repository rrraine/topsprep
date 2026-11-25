import {
  SHORT_ANSWER_POINTS,
  type GradingMethod,
  type ShortAnswerContentData,
} from '@topsprep/types';
import { normalizeAnswerText, roundPoints } from './text-match.util.js';

export interface ShortAnswerGrade {
  pointsAwarded: number;
  isCorrect: boolean;
  /** The accepted answers the student matched, in authored order. */
  matchedAnswers: string[];
  /** One entry per blank, in the student's answer order — whether that exact blank matched its
   *  corresponding accepted answer. Position-based, unlike `matchedAnswers` (which only lists
   *  matched text and loses which blank it came from) — the per-blank UI highlight must use this,
   *  not a text lookup into `matchedAnswers`, or a blank whose text happens to equal a *different*
   *  blank's correct answer gets wrongly highlighted green. */
  matchedByIndex: boolean[];
  methods: GradingMethod[];
}

/**
 * @description Short Answer scoring formula (spec): `10 / answers.length × correct`, capped at
 * full credit — e.g. 3 of 4 accepted answers matched scores 7.5.
 */
export function shortAnswerPoints(
  correctCount: number,
  requiredCount: number,
  maxPoints: number = SHORT_ANSWER_POINTS,
): number {
  const required = Math.max(1, requiredCount);
  return roundPoints((maxPoints / required) * Math.min(correctCount, required));
}

/**
 * @description Short Answer grading: exact match only, one blank at a time, in the order the
 * candidates are already spelled out in the question text (e.g. "term for Ⓐ, Ⓑ, Ⓒ") — the
 * student's entry at position `i` must exactly equal `content.answers[i]` (trimmed, same case).
 * No fuzzy or alias matching — that was only useful for open-recall answers, which this
 * already-candidate-scoped format doesn't have.
 */
export function gradeShortAnswer(
  content: ShortAnswerContentData,
  answers: string[],
  maxPoints: number = SHORT_ANSWER_POINTS,
): ShortAnswerGrade {
  const entries = answers.map(normalizeAnswerText);
  const normalizedAccepted = content.answers.map(normalizeAnswerText);

  const matchedByIndex = content.answers.map(
    (_, index) => entries[index] === normalizedAccepted[index],
  );
  // `matchedAnswers` keeps the originally-authored text (for display, e.g. "You covered: TCP"),
  // matching is done on the normalized form.
  const matchedAnswers = content.answers.filter((_, index) => matchedByIndex[index]);
  const methods: GradingMethod[] = matchedAnswers.length > 0 ? ['exact-match'] : [];

  return {
    pointsAwarded: shortAnswerPoints(matchedAnswers.length, content.answers.length, maxPoints),
    isCorrect: matchedAnswers.length >= content.answers.length,
    matchedAnswers,
    matchedByIndex,
    methods,
  };
}
