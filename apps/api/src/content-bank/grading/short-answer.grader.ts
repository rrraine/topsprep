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
 * Canonical form for one code blank: case-sensitive, every symbol kept, all whitespace dropped
 * (`i + 1` equals `i+1`). `normalizeAnswerText` can't be used — it would turn `<=`, `%` and `==`
 * into the same empty string.
 */
function normalizeCodeAnswer(value: string): string {
  return value.replace(/\s+/g, '');
}

/** Separators between the members of an attribute-set answer (authored key and typed answer). */
const SET_SEPARATOR = /[,;\n]+/;

/**
 * @description The members of an attribute-SET answer key, or `null` when the item is an ordinary
 * short answer. Convention (no schema change): ONE `answers` entry that lists two or more
 * comma/semicolon-separated members, e.g. `["Class, name, Grade"]` — the question then has a
 * single blank ("Your answer") and the members may be typed in any order. Several entries (one
 * per blank, e.g. Q2's three terms) never count as a set, so they keep positional grading.
 */
export function attributeSetOf(content: ShortAnswerContentData): string[] | null {
  if (content.answers.length !== 1) return null;
  const members = content.answers[0]!.split(SET_SEPARATOR)
    .map((member) => member.trim())
    .filter(Boolean);
  return members.length >= 2 ? members : null;
}

/** Splits the student's typed set into normalized members. Commas/semicolons/newlines first; if
 *  that gives the wrong count, a trailing "and"/"&" ("a, b and c") is tried as well. */
function studentSetMembers(answers: string[], expectedCount: number): string[] {
  const raw = answers.join(',');
  const split = (pattern: RegExp): string[] =>
    raw.split(pattern).map(normalizeAnswerText).filter(Boolean);
  const plain = split(SET_SEPARATOR);
  if (plain.length === expectedCount) return plain;
  const withAnd = split(/[,;\n]+|\s+and\s+|\s+&\s+/i);
  return withAnd.length === expectedCount ? withAnd : plain;
}

/**
 * Grades an attribute-set answer: order-, case- and separator-insensitive. Each key member
 * matched once earns its share of the points; a member typed that is not in the key (or a
 * duplicate) cancels one matched member, so listing everything cannot score full marks.
 */
function gradeAttributeSet(
  members: string[],
  answers: string[],
  maxPoints: number,
): ShortAnswerGrade {
  const keyMembers = members.map(normalizeAnswerText);
  const typed = studentSetMembers(answers, members.length);
  const remaining = [...typed];
  const matchedMembers: string[] = [];
  keyMembers.forEach((key, index) => {
    const at = remaining.indexOf(key);
    if (at !== -1) {
      remaining.splice(at, 1);
      matchedMembers.push(members[index]!);
    }
  });
  const extras = remaining.length;
  const credited = Math.max(0, matchedMembers.length - extras);
  const isCorrect = matchedMembers.length === members.length && extras === 0;
  return {
    pointsAwarded: shortAnswerPoints(credited, members.length, maxPoints),
    isCorrect,
    matchedAnswers: matchedMembers,
    // One blank — the single box colors off the overall verdict.
    matchedByIndex: [isCorrect],
    methods: matchedMembers.length > 0 ? ['exact-match'] : [],
  };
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
  const attributeSet = content.codeBlanks ? null : attributeSetOf(content);
  if (attributeSet) return gradeAttributeSet(attributeSet, answers, maxPoints);

  const normalize = content.codeBlanks ? normalizeCodeAnswer : normalizeAnswerText;
  const entries = answers.map(normalize);
  const normalizedAccepted = content.answers.map(normalize);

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
