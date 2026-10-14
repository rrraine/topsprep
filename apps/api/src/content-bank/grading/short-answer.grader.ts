import {
  SHORT_ANSWER_POINTS,
  type GradingMethod,
  type IdentificationContentData,
} from '@topsprep/types';
import { isFuzzyMatch, normalizeAnswerText, roundPoints } from './text-match.util.js';

export interface IdentificationGrade {
  pointsAwarded: number;
  isCorrect: boolean;
  /** Model-answer `text` of each hit, in authored order. */
  matchedAnswers: string[];
  methods: GradingMethod[];
}

/**
 * @description Short Answer scoring formula (spec): `10 / requiredCount × correct`, capped at full
 * credit — e.g. "give three of these four principles" scores 3.33 per hit, 10 at three.
 */
export function shortAnswerPoints(correctCount: number, requiredCount: number): number {
  const required = Math.max(1, requiredCount);
  return roundPoints((SHORT_ANSWER_POINTS / required) * Math.min(correctCount, required));
}

/**
 * @description Identification pipeline: normalize → exact/alias match → fuzzy match → score. Only
 * the first `requiredCount` non-empty entries are graded, so listing every term you can think of
 * can't brute-force the required ones. Each entry can satisfy at most one model answer and each
 * model answer counts once. All exact/alias matches are claimed before any fuzzy match, so a
 * near-miss can't steal an entry that exactly matches a different model answer.
 */
export function gradeIdentification(
  content: IdentificationContentData,
  answers: string[],
): IdentificationGrade {
  const entries = answers
    .map(normalizeAnswerText)
    .filter((entry) => entry.length > 0)
    .slice(0, Math.max(1, content.requiredCount));

  const usedEntries = new Set<number>();
  const hitById = new Map<number, GradingMethod>();
  const accepted = content.answers.map((answer) => ({
    id: answer.id,
    text: normalizeAnswerText(answer.text),
    aliases: answer.aliases.map(normalizeAnswerText).filter(Boolean),
  }));

  for (const answer of accepted) {
    const index = entries.findIndex((entry, i) => !usedEntries.has(i) && entry === answer.text);
    const aliasIndex =
      index >= 0
        ? -1
        : entries.findIndex((entry, i) => !usedEntries.has(i) && answer.aliases.includes(entry));
    const claimed = index >= 0 ? index : aliasIndex;
    if (claimed >= 0) {
      usedEntries.add(claimed);
      hitById.set(answer.id, index >= 0 ? 'exact-match' : 'alias-match');
    }
  }

  for (const answer of accepted) {
    if (hitById.has(answer.id)) continue;
    const candidates = [answer.text, ...answer.aliases];
    const claimed = entries.findIndex(
      (entry, i) => !usedEntries.has(i) && candidates.some((term) => isFuzzyMatch(entry, term)),
    );
    if (claimed >= 0) {
      usedEntries.add(claimed);
      hitById.set(answer.id, 'fuzzy-match');
    }
  }

  const matchedAnswers = content.answers
    .filter((answer) => hitById.has(answer.id))
    .map((answer) => answer.text);
  const methods = [...new Set(hitById.values())];

  return {
    pointsAwarded: shortAnswerPoints(matchedAnswers.length, content.requiredCount),
    isCorrect: matchedAnswers.length >= content.requiredCount,
    matchedAnswers,
    methods: methods.length > 0 ? methods : ['exact-match'],
  };
}
