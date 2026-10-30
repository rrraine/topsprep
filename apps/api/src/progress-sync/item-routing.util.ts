import { BKT_PRIOR_L0 } from './bkt.util.js';

/** The four TOPCIT question types Zen/Study Area rotate across, in tie-break order.
 *  `CRITICAL_THINKING` (the `PracticeItem.type` schema enum's 5th value, not one of TOPCIT's own
 *  four) has no slot here — same reasoning as Mock Exam's `PAPER_TYPE_ORDER`/`toPaperItemType` in
 *  `mock-exam-blueprint.util.ts`. The caller excludes it from the candidate pool before mapping
 *  through `toRoutingItemType` below. */
export const ROUTING_ITEM_TYPES = ['MCQ', 'SHORT_ANSWER', 'DESCRIPTION', 'PERFORMANCE'] as const;
export type RoutingItemType = (typeof ROUTING_ITEM_TYPES)[number];

/** Maps the schema's `ItemType` to `RoutingItemType` — see `ROUTING_ITEM_TYPES`'s doc comment. */
export function toRoutingItemType(
  type: 'MULTIPLE_CHOICE' | 'SHORT_ANSWER' | 'DESCRIPTIVE' | 'PERFORMANCE',
): RoutingItemType {
  switch (type) {
    case 'MULTIPLE_CHOICE':
      return 'MCQ';
    case 'SHORT_ANSWER':
      return 'SHORT_ANSWER';
    case 'DESCRIPTIVE':
      return 'DESCRIPTION';
    case 'PERFORMANCE':
      return 'PERFORMANCE';
  }
}

/** Minimum pick weight for a domain/topic already at its target — strong areas still come up
 *  for review now and then, instead of disappearing from Zen Mode entirely. */
export const REVIEW_WEIGHT_FLOOR = 0.05;

/** Items answered this recently are deprioritized (not excluded) — spaced re-exposure. */
export const RECENT_EXPOSURE_DAYS = 7;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface RoutingCandidate {
  id: string;
  topicId: string;
  domainCode: string;
  type: RoutingItemType;
  /** 1–5. */
  difficulty: number;
}

export interface RoutingState {
  /** Topic estimates the student has; a missing topic reads as the BKT prior. */
  estimateByTopicId: Map<string, number>;
  /** Mastery target for the student's goal level (`targetMasteryFor`). */
  targetMastery: number;
  /** Items already answered or served in this session — never routed again in it. */
  excludedItemIds: Set<string>;
  /** Per-type count of items already answered or served in this session (drives rotation). */
  servedCountByType: Map<RoutingItemType, number>;
  /** When the student last answered each item, any session — for spaced re-exposure. */
  lastAnsweredAtByItemId: Map<string, Date>;
  now: Date;
  /** `Math.random`-compatible; injected so routing is deterministic under test. */
  random: () => number;
}

/** Topic difficulty the student is ready for: estimate 0 → 1, estimate 1 → 5. */
export function targetDifficultyFor(estimate: number): number {
  return Math.min(5, Math.max(1, Math.round(1 + 4 * estimate)));
}

function weightedPick<T>(entries: Array<{ value: T; weight: number }>, random: () => number): T {
  const total = entries.reduce((sum, entry) => sum + entry.weight, 0);
  let roll = random() * total;
  for (const entry of entries) {
    roll -= entry.weight;
    if (roll < 0) return entry.value;
  }
  // Floating-point slack on the last entry.
  return entries[entries.length - 1]!.value;
}

/**
 * @description Picks the next practice item — the Adaptive Engine's two-tier routing (domain, then
 * item) for Zen Mode, or item-only routing inside a Study Area topic. Pure; the caller supplies the
 * candidate pool (published items, already scoped to the topic for Study Area).
 *
 * 1. **Type** — the four TOPCIT types rotate equally: the type served least so far this session
 *    wins (ties in `ROUTING_ITEM_TYPES` order). Only types present in the pool are considered, so a
 *    bank that's MCQ-only today routes MCQ-only and picks up the other types as they're imported.
 * 2. **Domain** (Zen only) — which of the 4 TOPCIT subjects (M1–M4), weighted by how far the domain's
 *    average estimate sits below target.
 * 3. **Topic** — weighted by the same gap per topic; unpracticed topics read as the BKT prior, so
 *    they surface naturally.
 * 4. **Item** — difficulty closest to `targetDifficultyFor(topic estimate)`, preferring items not
 *    answered in the last `RECENT_EXPOSURE_DAYS`, random among equals.
 *
 * Steps 2–3 are weighted-random (never pure argmax) so an endless Zen session still varies — the
 * weakest area just comes up most often. Only the student's own estimates are used (rule #1).
 *
 * @returns `null` when every candidate has already been served this session.
 */
export function pickNextItem(
  candidates: RoutingCandidate[],
  state: RoutingState,
  mode: 'zen' | 'topic',
): RoutingCandidate | null {
  const available = candidates.filter((candidate) => !state.excludedItemIds.has(candidate.id));
  if (available.length === 0) return null;

  const estimateOf = (topicId: string): number =>
    state.estimateByTopicId.get(topicId) ?? BKT_PRIOR_L0;
  const gapWeight = (estimate: number): number =>
    Math.max(state.targetMastery - estimate, 0) + REVIEW_WEIGHT_FLOOR;

  // 1. Type rotation.
  const presentTypes = ROUTING_ITEM_TYPES.filter((type) =>
    available.some((candidate) => candidate.type === type),
  );
  const type = presentTypes.reduce((best, current) =>
    (state.servedCountByType.get(current) ?? 0) < (state.servedCountByType.get(best) ?? 0)
      ? current
      : best,
  );
  let pool = available.filter((candidate) => candidate.type === type);

  // 2. Domain tier (Zen only).
  if (mode === 'zen') {
    const domains = [...new Set(pool.map((candidate) => candidate.domainCode))];
    if (domains.length > 1) {
      const domain = weightedPick(
        domains.map((domainCode) => {
          const topicIds = [
            ...new Set(pool.filter((c) => c.domainCode === domainCode).map((c) => c.topicId)),
          ];
          const mean =
            topicIds.reduce((sum, topicId) => sum + estimateOf(topicId), 0) / topicIds.length;
          return { value: domainCode, weight: gapWeight(mean) };
        }),
        state.random,
      );
      pool = pool.filter((candidate) => candidate.domainCode === domain);
    }
  }

  // 3. Topic.
  const topicIds = [...new Set(pool.map((candidate) => candidate.topicId))];
  const topicId =
    topicIds.length === 1
      ? topicIds[0]!
      : weightedPick(
          topicIds.map((id) => ({ value: id, weight: gapWeight(estimateOf(id)) })),
          state.random,
        );
  pool = pool.filter((candidate) => candidate.topicId === topicId);

  // 4. Item: closest difficulty, then not seen recently, then random.
  const targetDifficulty = targetDifficultyFor(estimateOf(topicId));
  const recentCutoff = state.now.getTime() - RECENT_EXPOSURE_DAYS * MS_PER_DAY;
  const scored = pool.map((candidate) => {
    const lastAnswered = state.lastAnsweredAtByItemId.get(candidate.id);
    return {
      candidate,
      distance: Math.abs(candidate.difficulty - targetDifficulty),
      recent: lastAnswered !== undefined && lastAnswered.getTime() >= recentCutoff ? 1 : 0,
      tieBreak: state.random(),
    };
  });
  scored.sort((a, b) => a.distance - b.distance || a.recent - b.recent || a.tieBreak - b.tieBreak);
  return scored[0]!.candidate;
}

/**
 * @description Routes up to `count` items in one call, folding each pick back into the session
 * state (exclusion + type rotation) so a batch is as varied as one-at-a-time routing.
 */
export function pickNextItems(
  candidates: RoutingCandidate[],
  state: RoutingState,
  mode: 'zen' | 'topic',
  count: number,
): RoutingCandidate[] {
  const picked: RoutingCandidate[] = [];
  for (let index = 0; index < count; index += 1) {
    const next = pickNextItem(candidates, state, mode);
    if (!next) break;
    picked.push(next);
    state.excludedItemIds.add(next.id);
    state.servedCountByType.set(next.type, (state.servedCountByType.get(next.type) ?? 0) + 1);
  }
  return picked;
}
