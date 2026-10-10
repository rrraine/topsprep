import {
  SHORT_ANSWER_POINTS,
  type GradingMethod,
  type IdentificationContentData,
  type ShortAnswerTermMatch,
  type WrittenContentData,
} from '@topsprep/types';
import {
  containsPhrase,
  isFuzzyMatch,
  normalizeAnswerText,
  roundPoints,
} from './text-match.util.js';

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

export interface WrittenFreeCheck {
  /** Concept ids the free checker found. */
  conceptIds: number[];
  reasonFound: boolean;
  /** Sum of matched misconceptions' `penalty`, in concepts (see `effectiveConceptCount`). */
  misconceptionPenalty: number;
  /** Full credit decided without the AI fallback. */
  passes: boolean;
}

// A reason clause is one introduced by a causal connective ("…because X", "…so X").
const CAUSAL_CONNECTIVES = ['because', 'since', 'so', 'therefore', 'thus', 'hence', 'as a result'];

// Clause boundaries for pair matching — a concept's two terms must co-occur within one clause,
// so "a stack is LIFO but a queue is FIFO" can't pair "stack" with "fifo".
const CLAUSE_SPLIT = /[.;:!?\n]+|,\s*|\b(?:but|whereas|while|however)\b/i;

/** Applies the item's `aliasMap` (phrase → canonical key word), longest phrase first, so "last in
 *  first out" becomes "lifo" before any shorter overlapping phrase is considered. */
function applyAliasMap(text: string, aliasMap: Record<string, string>): string {
  const entries = Object.entries(aliasMap)
    .map(([phrase, canonical]) => [normalizeAnswerText(phrase), normalizeAnswerText(canonical)])
    .filter(([phrase]) => phrase)
    .sort((a, b) => (b[0]?.length ?? 0) - (a[0]?.length ?? 0));

  let result = ` ${text} `;
  for (const [phrase, canonical] of entries) {
    result = result.split(` ${phrase} `).join(` ${canonical} `);
  }
  return result.trim().replace(/\s+/g, ' ');
}

function removeNeutral(text: string, neutral: string[]): string {
  let result = ` ${text} `;
  for (const phrase of neutral.map(normalizeAnswerText).filter(Boolean)) {
    result = result.split(` ${phrase} `).join(' ');
  }
  return result.trim().replace(/\s+/g, ' ');
}

function termMatchesClause(
  match: ShortAnswerTermMatch,
  clause: string,
  normalizeTerm: (term: string) => string,
): boolean {
  const pairs = match.type === 'pair' ? [match.terms] : match.pairs;
  return pairs.some(
    ([first, second]) =>
      containsPhrase(clause, normalizeTerm(first)) && containsPhrase(clause, normalizeTerm(second)),
  );
}

/**
 * @description The Written short-answer "free checker" — deterministic concept matching that
 * catches obviously-correct answers before the AI fallback runs. Text is normalized, `aliasMap`
 * rewrites synonyms to canonical key words, `neutral` filler is dropped, then:
 * - a concept is hit when both terms of its pair (or of any `anyPair` pair) appear in one clause;
 * - a reason is hit when one of its terms appears in a clause opened by a causal connective;
 * - each matched misconception subtracts its `penalty` (in concepts) from the hit count.
 *
 * `passes` (full credit, no AI) requires enough concepts after penalties, no misconception, and —
 * when the item defines reasons — at least one reason.
 */
export function freeCheckWritten(content: WrittenContentData, text: string): WrittenFreeCheck {
  const normalizeTerm = (term: string): string =>
    applyAliasMap(normalizeAnswerText(term), content.aliasMap);

  const clauses = text
    .split(CLAUSE_SPLIT)
    .map((clause) =>
      removeNeutral(applyAliasMap(normalizeAnswerText(clause), content.aliasMap), content.neutral),
    )
    .filter(Boolean);

  const conceptIds = content.concepts
    .filter((concept) =>
      clauses.some((clause) => termMatchesClause(concept, clause, normalizeTerm)),
    )
    .map((concept) => concept.id);

  const causalClauses = clauses.filter((clause) =>
    CAUSAL_CONNECTIVES.some((connective) => containsPhrase(clause, connective)),
  );
  const reasonFound = content.reasons.some((reason) =>
    reason.terms.some((term) =>
      causalClauses.some((clause) => containsPhrase(clause, normalizeTerm(term))),
    ),
  );

  const misconceptionPenalty = content.misconceptions
    .filter((misconception) =>
      clauses.some((clause) => termMatchesClause(misconception, clause, normalizeTerm)),
    )
    .reduce((sum, misconception) => sum + Math.max(0, misconception.penalty), 0);

  const passes =
    misconceptionPenalty === 0 &&
    conceptIds.length >= content.requiredCount &&
    (content.reasons.length === 0 || reasonFound);

  return { conceptIds, reasonFound, misconceptionPenalty, passes };
}

/** Concepts hit, net of misconception penalties — the `correct` term in `shortAnswerPoints`. */
export function effectiveConceptCount(conceptIds: number[], misconceptionPenalty: number): number {
  return Math.max(0, conceptIds.length - misconceptionPenalty);
}
