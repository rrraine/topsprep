import type { PracticalKindValue } from '../constants/practical.constant.js';
import type { PracticeItemContext } from './practice-item-context.interface.js';
import type { TopcitModuleCode } from './student-dashboard.interface.js';

// `diagram`/`code` are the Practical Playground types.
export type MockExamQuestionType = 'mcq' | 'short-answer' | 'diagram' | 'code';

/** Fields every Mock Exam question carries, whatever its type. */
export interface MockExamQuestionCommon {
  id: string;
  /** The official subject this paper slot belongs to, e.g. `M1`. */
  subjectCode: TopcitModuleCode;
  subjectName: string;
  /** What the item is worth when graded — its real content-bank points. */
  points: number;
  /** The item's real type, e.g. "Multiple choice", "Descriptive" — finer than `type`, which only
   *  says which answer input to render. */
  typeLabel: string;
  /** The scenario/code/table/image the question refers to, shown in its own box beside the
   *  prompt (never merged into `prompt`). Absent or `null` when the item has none. */
  context?: PracticeItemContext | null;
}

export interface MockExamMcqQuestion extends MockExamQuestionCommon {
  type: 'mcq';
  prompt: string;
  options: string[];
}

export interface MockExamShortAnswerQuestion extends MockExamQuestionCommon {
  type: 'short-answer';
  prompt: string;
  /** How many separate answers the question asks for — each gets a labelled blank (A, B, C…).
   *  Absent or 1 means a single answer box. */
  requiredCount?: number;
  /** How many sub-questions a Descriptive question has (2 or more). */
  subQuestionCount?: number;
}

export interface MockExamDiagramQuestion extends MockExamQuestionCommon {
  type: 'diagram';
  prompt: string;
  practicalKind: PracticalKindValue;
}

export interface MockExamCodeQuestion extends MockExamQuestionCommon {
  type: 'code';
  prompt: string;
  practicalKind: PracticalKindValue;
}

export type MockExamQuestion =
  | MockExamMcqQuestion
  | MockExamShortAnswerQuestion
  | MockExamDiagramQuestion
  | MockExamCodeQuestion;

export interface MockExamMeta {
  title: string;
  subtitle: string;
  /** Time left in the attempt, in seconds, as of the response — drives the header countdown. */
  durationSeconds: number;
  /** ISO 8601 deadline — the server rejects answers after it and auto-submits the attempt. */
  endsAt?: string;
  /** ISO 8601 — when this attempt started (the header's "Test date"). */
  startedAt: string;
  /** This student's Nth Mock Exam (the header's "Session no."), counted the same way as the
   *  "Mock Exam #N" results title. */
  sessionNumber: number;
  /** The full paper's time limit in seconds (the timer's "/ 02:30:00"). */
  totalSeconds: number;
}

/** One question's persisted answer. `value` is interpretation-per-type: option id, free text,
 *  draw.io XML, or source code. */
export interface MockExamAnswer {
  value: string;
  /** Code answers only: the programming language the code was saved with. */
  language?: string;
  /** ISO 8601 timestamp of the last successful autosave, or `null` if never saved. */
  savedAt: string | null;
}

export interface MockExamAttempt {
  id: string;
  meta: MockExamMeta;
  questions: MockExamQuestion[];
  /** Keyed by question id — absent entries are unanswered. */
  answers: Record<string, MockExamAnswer>;
  flaggedQuestionIds: string[];
}

/** The fixed official structure, shown on the confirmation screen before starting. */
export interface MockExamStructure {
  totalItems: number;
  totalPoints: number;
  durationMinutes: number;
  subjects: Array<{ code: string; name: string; itemCount: number; points: number }>;
}

/**
 * Whether the student can start a Mock Exam now. Attempts are unlimited, but only one can be in
 * progress at a time, and a short cooldown follows each submission.
 * - `available` — can start now.
 * - `in-progress` — an attempt is still open; resume it.
 * - `insufficient-items` — the question bank can't fill the official 75-item paper yet.
 * - `cooldown` — a Mock Exam was just submitted; see `cooldownEndsAt`.
 */
export type MockExamAvailability = 'available' | 'in-progress' | 'insufficient-items' | 'cooldown';

export interface MockExamEligibility {
  availability: MockExamAvailability;
  inProgressAttemptId: string | null;
  /** The most recent submitted attempt, for a "View last result" link. */
  lastResultAttemptId: string | null;
  /** When `availability` is `cooldown`, when a new attempt may start — otherwise `null`. */
  cooldownEndsAt: string | null;
  structure: MockExamStructure;
}

export interface StartMockExamResult {
  attemptId: string;
  /** `true` when the student's open attempt was returned instead of a new one. */
  resumed: boolean;
}

export interface SubmitMockExamResult {
  submittedAt: string;
}

/** One row of the result page's competency table — one per official subject. */
export interface MockExamCompetencyResult {
  area: 'Technology' | 'Business & Strategy' | 'Integration';
  name: string;
  scorePercent: number;
}

/** The post-submission report (`MockExamReport`). Feedback is only ever shown here, never during
 *  the attempt (design rule #5). */
export interface MockExamResult {
  attemptId: string;
  title: string;
  submittedAt: string;
  elapsedSeconds: number;
  /** Projected score as a percentage of 1000. */
  scorePercent: number;
  /** 0–1000 on TOPCIT's scale — an estimate from this app's own item bank, not a real-exam result. */
  projectedScore: number;
  /** The likely-score band around `projectedScore` — same fixed margin as the Progress page's
   *  score-card (`MOCK_EXAM_SCORE_RANGE_MARGIN`), for the Level meter's range band. */
  rangeLow: number;
  rangeHigh: number;
  /** `readinessEstimate`, 1–5. */
  readinessLevel: number;
  readinessLabel: string;
  answeredCount: number;
  totalCount: number;
  /** Items whose AI grading failed — left out of the score instead of counted wrong. */
  ungradedCount: number;
  competencies: MockExamCompetencyResult[];
}

/** One past attempt in the student's own Mock Exam history, newest first. */
export interface MockExamHistoryEntry {
  attemptId: string;
  submittedAt: string;
  projectedScore: number;
  readinessLabel: string;
  /** vs. the attempt immediately before this one; `null` for the oldest attempt. */
  changeFromPrevious: number | null;
}

/** The Progress page's score-card headline — the latest attempt plus a likely-range band. */
export interface MockExamScoreCard {
  estimatedScore: number;
  rangeLow: number;
  rangeHigh: number;
  changeFromPrevious: number;
}

/** The single topic most likely to move the student's projected score next — the topic with the
 *  largest mastery gain since the previous Mock Exam attempt (or since baseline, for the first). */
export interface MockExamBiggestGainTopic {
  domainCode: TopcitModuleCode;
  sectionNumber: string;
  title: string;
  subline: string;
  masteryPercent: number;
  topicId: string;
}

/** The Progress page's Mock Exam tab: full history plus the derived score-card and
 *  biggest-gain-topic cards, and each Knowledge Map section's mastery change since the previous
 *  attempt (or baseline, for the first) — keyed by `KnowledgeMapSection.id`. */
export interface MockExamHistoryOverview {
  history: MockExamHistoryEntry[];
  latest: MockExamScoreCard | null;
  biggestGainTopic: MockExamBiggestGainTopic | null;
  bySectionChange: Record<string, number>;
  /** A separate, always-available rough estimate from practice mastery alone (Zen/Targeted
   *  evidence only, never Mock Exam) — present even before the first attempt, unlike `latest`.
   *  Unofficial; never blended into the Mock-Exam-only score above. */
  roughPracticeProgress: number;
}

/** One M1–M4 row of the Dashboard Benchmark tab's domain comparison. */
export interface MockExamBenchmarkRow {
  code: TopcitModuleCode;
  name: string;
  yourPercent: number;
  benchmarkPercent: number;
}

/** Who a Benchmark group compares the student with. */
export type MockExamBenchmarkScope = 'all' | 'region' | 'school';

/**
 * One group of the Benchmark tab: every other student, the student's region, or their school.
 * `status` says whether there's anything to show — `'not-set'` when the student hasn't entered a
 * region/school, `'too-few'` when fewer than `MOCK_EXAM_BENCHMARK_MIN_GROUP_SIZE` (region/school)
 * or no (all users) other students fed it. Only `'ready'` groups carry numbers: a small group's
 * averages could give away one classmate's score, so the server never sends them.
 */
export interface MockExamBenchmarkGroup {
  scope: MockExamBenchmarkScope;
  /** e.g. "All users", "Region VII – Central Visayas", or the school as the student typed it —
   *  `null` when `status` is `'not-set'`. */
  label: string | null;
  status: 'ready' | 'too-few' | 'not-set';
  /** 0–100 — the share of the group your score beats or matches. `0` unless `'ready'`. */
  percentile: number;
  /** How many other students' latest attempts fed the group. `0` unless `'ready'`. */
  sampleSize: number;
  /** Evenly-spaced bucket counts across the 0–1000 scale (real aggregate counts, for the
   *  distribution curve's shape) — length is the number of buckets. Empty unless `'ready'`. */
  curve: number[];
  /** Empty unless `'ready'`. */
  rows: MockExamBenchmarkRow[];
}

/**
 * The Dashboard Benchmark tab (v4.1, overrides design rule #1 per `CLOSED_DECISIONS.md` — the
 * developer explicitly asked for peer comparison here, and later for the region/school groups).
 * Built only from other students' latest submitted Mock Exam report per student — never any other
 * student's identity or individual score. `null` until the student has submitted a Mock Exam
 * themselves (nothing to benchmark).
 */
export interface MockExamBenchmark {
  yourScore: number;
  /** Always all three, in `all`, `region`, `school` order. */
  groups: MockExamBenchmarkGroup[];
}
