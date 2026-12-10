import {
  CRITICAL_THINKING_SCORE_TIERS,
  DESCRIPTIVE_POINTS,
  MCQ_POINTS,
  MOCK_EXAM_SUBJECTS,
  MOCK_EXAM_TYPE_SCORE_WEIGHTS,
  SHORT_ANSWER_POINTS,
  topcitLevelForScore,
} from '@topsprep/types';

/** Question types in the order a TOPCIT paper presents them within a subject. `PERFORMANCE` was
 *  dropped from the schema entirely and has no slot. `CRITICAL_THINKING` isn't one of the
 *  official TOPCIT types either, but every Mock Exam must show (and grade) all four live item
 *  types the content bank holds, so it gets a slot too (2026-11-10 — see `CLOSED_DECISIONS.md`). */
export const PAPER_TYPE_ORDER = [
  'MCQ',
  'SHORT_ANSWER',
  'DESCRIPTION',
  'CRITICAL_THINKING',
] as const;
export type PaperItemType = (typeof PAPER_TYPE_ORDER)[number];

// Typical points per item, used only to turn the official score-weight shares into question
// counts. Critical Thinking has no fixed point value (admin-set per item, one of
// `CRITICAL_THINKING_SCORE_TIERS`) — the tiers' average stands in for "typical" here.
const TYPICAL_CRITICAL_THINKING_POINTS =
  CRITICAL_THINKING_SCORE_TIERS.reduce((sum, tier) => sum + tier, 0) /
  CRITICAL_THINKING_SCORE_TIERS.length;

const TYPICAL_POINTS: Record<PaperItemType, number> = {
  MCQ: MCQ_POINTS,
  SHORT_ANSWER: SHORT_ANSWER_POINTS,
  DESCRIPTION: DESCRIPTIVE_POINTS,
  CRITICAL_THINKING: TYPICAL_CRITICAL_THINKING_POINTS,
};

export interface PaperCandidate {
  id: string;
  topicId: string;
  /** Domain code, `M1`–`M4`. */
  subjectCode: string;
  type: PaperItemType;
  /** A fill-in-the-blank code item — `assemblePaper` puts one on every paper when any exists. */
  codeBlank?: boolean;
}

export interface PaperSlot {
  itemId: string;
  subjectCode: string;
  type: PaperItemType;
}

/** Hamilton's largest-remainder rounding — integers that sum exactly to `total`. */
function largestRemainder(shares: number[], total: number): number[] {
  const sum = shares.reduce((acc, share) => acc + share, 0);
  if (sum === 0) return shares.map(() => 0);
  const raw = shares.map((share) => (share / sum) * total);
  const floors = raw.map(Math.floor);
  let left = total - floors.reduce((acc, value) => acc + value, 0);
  const order = raw
    .map((value, index) => ({ index, remainder: value - Math.floor(value) }))
    .sort((a, b) => b.remainder - a.remainder);
  for (const { index } of order) {
    if (left <= 0) break;
    floors[index]! += 1;
    left -= 1;
  }
  return floors;
}

/**
 * @description How many items of each type a subject's slice of the paper should hold. Aims at
 * each type's score-weight share (MCQ 19%, Short Answer 12%, Description 21%, Critical Thinking
 * 48% — standing in for the official exam's Performance share) converted to question counts via
 * typical per-item points, then caps each type at what the bank actually has and hands the
 * shortfall to the types that do have items (MCQ first). An MCQ-only bank therefore yields an
 * all-MCQ paper with the official subject counts.
 */
export function typeQuotas(
  itemCount: number,
  availableByType: Record<PaperItemType, number>,
): Record<PaperItemType, number> {
  const targets = largestRemainder(
    PAPER_TYPE_ORDER.map((type) => MOCK_EXAM_TYPE_SCORE_WEIGHTS[type] / TYPICAL_POINTS[type]),
    itemCount,
  );
  const quotas = Object.fromEntries(
    PAPER_TYPE_ORDER.map((type, index) => [type, Math.min(targets[index]!, availableByType[type])]),
  ) as Record<PaperItemType, number>;

  let shortfall = itemCount - PAPER_TYPE_ORDER.reduce((sum, type) => sum + quotas[type], 0);
  for (const type of PAPER_TYPE_ORDER) {
    if (shortfall <= 0) break;
    const extra = Math.min(shortfall, availableByType[type] - quotas[type]);
    quotas[type] += extra;
    shortfall -= extra;
  }
  return quotas;
}

/** Whether the bank can fill every subject's official item count. */
export function canAssemblePaper(candidates: PaperCandidate[]): boolean {
  return MOCK_EXAM_SUBJECTS.every(
    (subject) =>
      candidates.filter((candidate) => candidate.subjectCode === subject.code).length >=
      subject.itemCount,
  );
}

function shuffle<T>(values: T[], random: () => number): T[] {
  const copy = [...values];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap]!, copy[index]!];
  }
  return copy;
}

/**
 * @description Picks `count` items spread across as many topics as possible: items not yet on
 * one of the student's earlier papers first, then round-robin over topics in random order.
 */
function pickSpread(
  pool: PaperCandidate[],
  count: number,
  previouslyUsed: Set<string>,
  random: () => number,
): PaperCandidate[] {
  const ordered = [
    ...shuffle(
      pool.filter((candidate) => !previouslyUsed.has(candidate.id)),
      random,
    ),
    ...shuffle(
      pool.filter((candidate) => previouslyUsed.has(candidate.id)),
      random,
    ),
  ];
  const byTopic = new Map<string, PaperCandidate[]>();
  for (const candidate of ordered) {
    const bucket = byTopic.get(candidate.topicId) ?? [];
    bucket.push(candidate);
    byTopic.set(candidate.topicId, bucket);
  }
  // Topics holding unused items first, so rotation reaches them before reused ones.
  const queues = [...byTopic.values()];
  const picked: PaperCandidate[] = [];
  while (picked.length < count && queues.some((queue) => queue.length > 0)) {
    for (const queue of queues) {
      const next = queue.shift();
      if (next) picked.push(next);
      if (picked.length >= count) break;
    }
  }
  return picked;
}

/**
 * @description Assembles one 75-item paper: each official subject's exact item count (M1 21, M2 19,
 * M3 18, M4 17), its type mix from `typeQuotas`, items spread across topics and preferring ones
 * the student hasn't had on an earlier paper. Ordered subject by subject, MCQ → Short Answer →
 * Description → Critical Thinking within each, like the real exam orders its own types.
 * @returns `null` when the bank can't fill the official structure.
 */
export function assemblePaper(
  candidates: PaperCandidate[],
  previouslyUsed: Set<string>,
  random: () => number,
): PaperSlot[] | null {
  if (!canAssemblePaper(candidates)) return null;

  const paper: PaperSlot[] = [];
  for (const subject of MOCK_EXAM_SUBJECTS) {
    const subjectPool = candidates.filter((candidate) => candidate.subjectCode === subject.code);
    const availableByType = Object.fromEntries(
      PAPER_TYPE_ORDER.map((type) => [
        type,
        subjectPool.filter((candidate) => candidate.type === type).length,
      ]),
    ) as Record<PaperItemType, number>;
    const quotas = typeQuotas(subject.itemCount, availableByType);

    for (const type of PAPER_TYPE_ORDER) {
      const picked = pickSpread(
        subjectPool.filter((candidate) => candidate.type === type),
        quotas[type],
        previouslyUsed,
        random,
      );
      paper.push(
        ...picked.map((candidate) => ({
          itemId: candidate.id,
          subjectCode: subject.code,
          type,
        })),
      );
    }
  }
  return withCodeBlankItem(paper, candidates, previouslyUsed, random);
}

/**
 * @description Makes sure the paper holds at least one fill-in-the-blank code item when the bank
 * has one. If the random pick left them all out, one (preferring an item the student hasn't seen
 * on an earlier paper) takes the last slot of its own subject. That slot is the subject's last
 * type in `PAPER_TYPE_ORDER` order, and a code item is Critical Thinking (the last type), so the
 * paper stays in order and every subject keeps its official item count.
 */
function withCodeBlankItem(
  paper: PaperSlot[],
  candidates: PaperCandidate[],
  previouslyUsed: Set<string>,
  random: () => number,
): PaperSlot[] {
  const codeBlankIds = new Set(
    candidates.filter((candidate) => candidate.codeBlank).map((candidate) => candidate.id),
  );
  if (codeBlankIds.size === 0 || paper.some((slot) => codeBlankIds.has(slot.itemId))) {
    return paper;
  }
  const pool = candidates.filter((candidate) => candidate.codeBlank);
  const fresh = pool.filter((candidate) => !previouslyUsed.has(candidate.id));
  const choices = fresh.length > 0 ? fresh : pool;
  const chosen = choices[Math.floor(random() * choices.length)]!;
  const slotIndex = paper.findLastIndex((slot) => slot.subjectCode === chosen.subjectCode);
  if (slotIndex === -1) return paper;
  const result = [...paper];
  result[slotIndex] = {
    itemId: chosen.id,
    subjectCode: chosen.subjectCode,
    type: 'CRITICAL_THINKING',
  };
  return result;
}

/** One graded paper slot, as scoring reads it. */
export interface ScoredSlot {
  subjectCode: string;
  maxPoints: number;
  /** `null` = unanswered (counts 0) — see `ungraded` for AI failures. */
  pointsAwarded: number | null;
  /** AI grading failed: left out of the subject's scale instead of counted wrong. */
  ungraded: boolean;
}

export interface SubjectScore {
  code: string;
  name: string;
  area: 'Technology' | 'Business & Strategy';
  earnedRawPoints: number;
  possibleRawPoints: number;
  /** This subject's share of the 1000-point scale. */
  officialPoints: number;
  scaledScore: number;
  percent: number;
}

export interface PaperScore {
  subjects: SubjectScore[];
  projectedScore: number;
  readinessLevel: number;
}

/**
 * @description Scores a paper onto TOPCIT's 1000-point scale. Within each subject, the share of
 * raw item points earned is applied to that subject's official points (M1 365, M2 265, M3 235,
 * M4 135) — so a subject always weighs what it does on the real exam, whatever item types the
 * bank could supply. Unanswered items count as 0; ungraded ones are left out of the subject's
 * denominator. The sum maps to a TOPCIT level (0–199 → 1 … 800–1000 → 5).
 */
export function scorePaper(slots: ScoredSlot[]): PaperScore {
  const subjects = MOCK_EXAM_SUBJECTS.map((subject) => {
    const scored = slots.filter((slot) => slot.subjectCode === subject.code && !slot.ungraded);
    const possibleRawPoints = scored.reduce((sum, slot) => sum + slot.maxPoints, 0);
    const earnedRawPoints = scored.reduce((sum, slot) => sum + (slot.pointsAwarded ?? 0), 0);
    const share = possibleRawPoints > 0 ? earnedRawPoints / possibleRawPoints : 0;
    return {
      code: subject.code,
      name: subject.name,
      area: subject.area,
      earnedRawPoints: Math.round(earnedRawPoints * 100) / 100,
      possibleRawPoints,
      officialPoints: subject.points,
      scaledScore: Math.round(subject.points * share),
      percent: Math.round(share * 100),
    };
  });
  const projectedScore = Math.min(
    1000,
    subjects.reduce((sum, subject) => sum + subject.scaledScore, 0),
  );
  return { subjects, projectedScore, readinessLevel: topcitLevelForScore(projectedScore) };
}
