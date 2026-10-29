// MOCK: backend endpoint not built yet. Mock Exam score history/range/trend has no backend
// support (see CLOSED_DECISIONS.md § API-ENDPOINTS, "screens with no backing data"). This file
// is swappable for a real endpoint later without touching `progress/page.tsx`'s component layer.
// Field names follow `MockExamResult` (`@topsprep/types`) so a real history endpoint can return
// the same shape each row already expects.

export interface MockExamScoreEntry {
  attemptId: string;
  /** ISO 8601 submission timestamp. */
  submittedAt: string;
  /** 0–1000 on TOPCIT's scale (`projectedScore` in `MockExamResult`). */
  projectedScore: number;
  readinessLabel: string;
  /** Change vs. the previous attempt's `projectedScore`, or `null` for the first attempt. */
  changeFromPrevious: number | null;
}

/** Newest first, matching `PbTimelineList`'s default "first entry is newest" convention. */
export const MOCK_MOCK_EXAM_SCORES: MockExamScoreEntry[] = [
  {
    attemptId: 'mock-attempt-5',
    submittedAt: '2026-10-25T14:14:00+08:00',
    projectedScore: 612,
    readinessLabel: 'Level 4 — Proficient',
    changeFromPrevious: 48,
  },
  {
    attemptId: 'mock-attempt-4',
    submittedAt: '2026-10-18T10:02:00+08:00',
    projectedScore: 564,
    readinessLabel: 'Level 3 — Competent',
    changeFromPrevious: 22,
  },
  {
    attemptId: 'mock-attempt-3',
    submittedAt: '2026-10-11T16:40:00+08:00',
    projectedScore: 542,
    readinessLabel: 'Level 3 — Competent',
    changeFromPrevious: -15,
  },
  {
    attemptId: 'mock-attempt-2',
    submittedAt: '2026-10-04T09:21:00+08:00',
    projectedScore: 557,
    readinessLabel: 'Level 3 — Competent',
    changeFromPrevious: 65,
  },
  {
    attemptId: 'mock-attempt-1',
    submittedAt: '2026-09-27T11:05:00+08:00',
    projectedScore: 492,
    readinessLabel: 'Level 2 — Novice',
    changeFromPrevious: null,
  },
];

export interface MockScoreCardData {
  /** The latest attempt's `projectedScore` (0–1000). */
  estimatedScore: number;
  /** The likely-range band shown under the level meter. */
  rangeLow: number;
  rangeHigh: number;
  changeFromPrevious: number;
}

/** The score card's headline numbers — the latest row of `MOCK_MOCK_EXAM_SCORES`, plus a range. */
export const MOCK_SCORE_CARD: MockScoreCardData = {
  estimatedScore: 612,
  rangeLow: 590,
  rangeHigh: 635,
  changeFromPrevious: 48,
};

export interface MockBiggestGainTopic {
  domainCode: 'M1' | 'M2' | 'M3' | 'M4';
  sectionNumber: string;
  title: string;
  /** e.g. "M3 Systems & Security · up to +30 pts" (Std §6.12 session row subline). */
  subline: string;
  masteryPercent: number;
  topicId: string;
}

/** "Biggest gain": the single topic most likely to move the student's projected score. */
export const MOCK_BIGGEST_GAIN_TOPIC: MockBiggestGainTopic = {
  domainCode: 'M3',
  sectionNumber: '3.5',
  title: 'Cryptography',
  subline: 'M3 Systems & Security · up to +30 pts',
  masteryPercent: 20,
  topicId: 'cryptography',
};

/**
 * By-domain section-vs-previous-attempt deltas. The Knowledge Map's real sections (from
 * `fetchKnowledgeMap`) don't carry a per-attempt comparison yet — there's no session-to-session
 * history to compare against — so this is a deterministic placeholder pattern, cycled by a
 * section's position in its area, rather than real "change since last Mock Session" data.
 */
const BY_DOMAIN_CHANGE_PATTERN = [4, -2, 6, -1, 3, -4, 2, 1] as const;
export function mockByDomainChange(sectionIndex: number): number {
  return BY_DOMAIN_CHANGE_PATTERN[sectionIndex % BY_DOMAIN_CHANGE_PATTERN.length] ?? 0;
}
