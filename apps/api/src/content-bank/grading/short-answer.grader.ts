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
  methods: GradingMethod[];
}

/**
 * @description Short Answer scoring formula (spec): `10 / answers.length × correct`, capped at
 * full credit — e.g. 3 of 4 accepted answers matched scores 7.5.
 */
export function shortAnswerPoints(correctCount: number, requiredCount: number): number {
  const required = Math.max(1, requiredCount);
  return roundPoints((SHORT_ANSWER_POINTS / required) * Math.min(correctCount, required));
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
): ShortAnswerGrade {
  const entries = answers.map(normalizeAnswerText);
  const normalizedAccepted = content.answers.map(normalizeAnswerText);

  // `matchedAnswers` keeps the originally-authored text (for display, e.g. "You covered: TCP"),
  // matching is done on the normalized form.
  const matchedAnswers = content.answers.filter(
    (_, index) => entries[index] === normalizedAccepted[index],
  );
  const methods: GradingMethod[] = matchedAnswers.length > 0 ? ['exact-match'] : [];

  return {
    pointsAwarded: shortAnswerPoints(matchedAnswers.length, content.answers.length),
    isCorrect: matchedAnswers.length >= content.answers.length,
    matchedAnswers,
    methods,
  };
}
