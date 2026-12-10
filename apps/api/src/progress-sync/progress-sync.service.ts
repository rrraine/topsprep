import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  POOL_QUESTION_FILTER,
  QuestionType,
  Role,
  SessionMode,
  SessionStatus,
  Prisma,
  type PracticeSession,
} from '@topsprep/db';
import {
  DESCRIPTIVE_POINTS,
  isCodeBlankItem,
  MCQ_POINTS,
  SHORT_ANSWER_POINTS,
  type ContentBankItemType,
  type GradedPreAssessmentResponse,
  type PracticalKindValue,
  type PracticeConfig,
  type PreAssessmentDomainScore,
  type TopcitModuleCode,
} from '@topsprep/types';
import { PrismaService } from '../prisma/index.js';
import {
  BKT_GUESS,
  BKT_GUESS_SHORT_ANSWER,
  BKT_PRIOR_L0,
  computeMasteryEstimate,
  diagnosticPrior,
  isRubricPass,
  type BktObservation,
} from './bkt.util.js';
import { buildCohortMastery, type CohortMastery } from './cohort-mastery.util.js';
import {
  pickNextItems,
  toRoutingItemType,
  type RoutingCandidate,
  type RoutingItemType,
} from './item-routing.util.js';
import { SIMULATION_TIME_GRACE_SECONDS } from './constants/simulation-exam.constant.js';
import {
  countAnsweredNumbers,
  isSimulationAttemptStale,
  isSimulationTimeUp,
  loadSimulationPaper,
  numberedQuestionCount,
  paperNumbersById,
  paperPointsById,
  paperTotalPoints,
  type SimulationPaperItem,
} from './simulation-exam.util.js';
import { withCodeBlankFirst } from './practical-playground.util.js';
import { startOfStudyDay, studyDayKeysBackFrom, toStudyDayKey } from './study-day.util.js';
import {
  nearestTopicPrior,
  type DiagnosticTopicMatch,
  type TopicHierarchyRef,
} from './topic-proximity.util.js';

interface ModuleStatus {
  module: string;
  ready: boolean;
}

/** Seeding can update one row per practised topic over a network DB, so allow more than Prisma's
 *  default 5s timeout / 2s maxWait. */
const PRE_ASSESSMENT_TRANSACTION_OPTIONS = { timeout: 15_000, maxWait: 5_000 };

/** Points a viewed-but-skipped question would have been worth — same fixed-per-type values
 *  `content-bank/grading/item-content.util.ts`'s `maxPointsFor` uses, without needing that
 *  question's full gradable content (a skipped item never has one here). */
function skippedQuestionMaxPoints(question: {
  type: QuestionType;
  criticalThinkingScore: number | null;
}): number {
  switch (question.type) {
    case QuestionType.MULTIPLE_CHOICE:
      return MCQ_POINTS;
    case QuestionType.SHORT_ANSWER:
      return SHORT_ANSWER_POINTS;
    case QuestionType.DESCRIPTIVE:
      return DESCRIPTIVE_POINTS;
    case QuestionType.CRITICAL_THINKING:
      return question.criticalThinkingScore ?? 0;
  }
}

/** A graded pre-assessment, ready to store — see `recordPreAssessmentResult`. */
export interface PreAssessmentResultInput {
  userId: string;
  version: number;
  form: string;
  responses: GradedPreAssessmentResponse[];
  domains: PreAssessmentDomainScore[];
  totalEarned: number;
  totalPossible: number;
}

/** A stored pre-assessment result. */
export interface StoredPreAssessmentResult {
  version: number;
  form: string;
  domains: PreAssessmentDomainScore[];
  totalEarned: number;
  totalPossible: number;
  submittedAt: Date;
}

/** The Initial Knowledge Graph Calculation's per-topic result: the BKT-computed mastery estimate
 * that now seeds the Knowledge Map for one syllabus topic. */
export interface TopicMasteryResult {
  topicId: string;
  topicName: string;
  domainCode: string;
  estimate: number;
  observationCount: number;
}

/** One server-graded Zen/Targeted answer, ready to persist — see `recordPracticeResponse`. */
export interface PracticeResponseInput {
  userId: string;
  sessionId: string;
  questionId: string;
  /** The item's topic — the mastery estimate this response may move. */
  topicId: string;
  /** `null` when grading couldn't complete — recorded, but never moves mastery. */
  isCorrect: boolean | null;
  pointsAwarded: number | null;
  maxPoints: number;
  /** `PracticeItemAnswer` — stored as-is in `QuestionResponse.responsePayload`. */
  responsePayload: unknown;
}

/** One graded Mock Exam answer, ready to persist — see `recordMockExamResponses`. */
export interface MockExamResponseInput {
  questionId: string;
  topicId: string;
  isCorrect: boolean | null;
  pointsAwarded: number | null;
  maxPoints: number;
  responsePayload: unknown;
}

export interface MockExamSubmission {
  userId: string;
  sessionId: string;
  /** Projected score as a percentage of 1000 — `PracticeSession.scorePercent`. */
  scorePercent: number;
  responses: MockExamResponseInput[];
}

export interface AnswerStats {
  answered: number;
  graded: number;
  correct: number;
}

/** Aggregate-only activity across every student — see `getPlatformActivity`. */
export interface PlatformActivity {
  /** Distinct students who started any session this study week. */
  activeStudentsThisWeek: number;
  /** Sessions started on each day of the study week, Monday first. */
  sessionsByDay: number[];
  completedSessions: number;
  studentsWithCompletedSessions: number;
  /** Students with at least one mastery estimate backed by answers — i.e. a live roadmap. */
  studentsWithMastery: number;
  mockExamsSubmittedThisWeek: number;
}

export interface StoredMasterySnapshot {
  topicId: string;
  estimate: number;
  isBaseline: boolean;
  recordedAt: Date;
}

/** One completed session for the Recent Sessions list — see `getRecentSessions`. */
export interface RecentSessionInfo {
  id: string;
  mode: SessionMode;
  completedAt: Date;
  /** Zen/Mock Exam only — 1-based ordinal among the student's sessions of the same mode
   *  (`getPracticeSessionSummary`'s same scheme), e.g. "Zen Session #3". `null` for Targeted,
   *  which is named by its topic instead (Standards §6.11) — except a Practical Playground
   *  (`practicalOnly`) Targeted session, which is numbered among those sessions. */
  sessionNumber: number | null;
  /** Targeted only — the session was a Practical Playground run (`config.practicalOnly`). */
  practicalOnly: boolean;
  /** Simulation Exam only — sum of the paper's per-question points (the score's denominator). */
  paperTotalPoints?: number;
  /** Simulation Exam only — the session ran a TOPCIT Simulation Exam paper. */
  simulation?: boolean;
  /** Simulation Exam only: original numbers fully answered (all parts), the row's question
   *  count. `answered` still counts stored parts. */
  answeredNumberCount?: number;
  /** Targeted only — names of the Topics the session was started against, in pick order. Empty
   *  when none can be resolved (e.g. a Topic was removed). */
  targetedTopicNames: string[];
  /** Mock Exam only. */
  projectedScore: number | null;
  answered: number;
  graded: number;
  correct: number;
  /** Zen/Targeted only — summed `pointsAwarded`/`maxPoints` across every item the session served
   *  and the student viewed (answered or skipped-after-opening), same scope as the Results page's
   *  max-points total (the Recent Sessions score line's "earned / possible" points), `null` when
   *  nothing was viewed. */
  points: { earned: number; possible: number } | null;
}

/** A stored per-topic estimate, as the Study Roadmap reads it. */
export interface StoredMasteryEstimate {
  topicId: string;
  estimate: number;
  observationCount: number;
  lastComputedAt: Date;
}

/** A practice session's identity for the session header — see `getPracticeSessionSummary`. */
export interface PracticeSessionInfo {
  id: string;
  mode: SessionMode;
  status: SessionStatus;
  /** 1-based ordinal of this session among the student's sessions of the same mode (a Practical
   *  Playground run is numbered among Practical Playground runs only, like Recent sessions). */
  sessionNumber: number;
  /** Targeted only — the session was a Practical Playground run (`config.practicalOnly`). */
  practicalOnly: boolean;
  /** Items already answered in this session, in answer order. */
  answeredItemIds: string[];
  startedAt: Date;
  /** Targeted only — the stored `PracticeConfig.timeLimitMin`. */
  timeLimitMin?: number;
  /** Targeted only — the stored `PracticeConfig.check`. */
  check?: 'each' | 'end';
  /** Simulation Exam only. */
  simulationExamId?: string;
  /** Simulation Exam only — sum of the paper's per-question points. */
  paperTotalPoints?: number;
}

/** One given item's raw data for the Results page — see `getSessionResponseDetails`. Skipped
 *  items (served but never answered) have `answered: false` and `null` for every response field. */
export interface SessionResponseDetail {
  questionId: string;
  answered: boolean;
  isCorrect: boolean | null;
  pointsAwarded: number | null;
  maxPoints: number | null;
  responsePayload: Prisma.JsonValue;
  type: QuestionType;
  criticalThinkingScore: number | null;
  practicalKind: PracticalKindValue | null;
  question: string;
  aiExplanationText: string;
  mcqOption: { options: string[]; correctAnswer: string[] } | null;
  modelAnswer: { modelText: string[]; modelDiagramXml: string | null } | null;
  /** Domain code, e.g. `M1`. */
  domainCode: string;
  /** Domain name, e.g. `Software Development`. */
  domainName: string;
  topicId: string;
  topicName: string;
  /** Simulation Exam only: the original TOPCIT question number (parts share one). */
  displayNumber?: number;
  /** Simulation Exam only: 1, 2, 3... for a part; `null` for a single-part question. */
  partNumber?: number | null;
}

/** One topic's mastery change for a TARGETED session's Results — see `getSessionTopicDeltas`.
 *  `from`/`to` are 0–100. */
export interface SessionTopicDeltaRow {
  topicId: string;
  name: string;
  from: number;
  to: number;
  inSession: boolean;
}

/** One domain's mastery change for the Results page — see `getSessionDomainDeltas`. `from`/`to`
 *  are already 0–100 (not the raw 0–1 estimate). */
export interface SessionDomainDeltaRow {
  code: string;
  name: string;
  from: number;
  to: number;
  inSession: boolean;
}

export interface RouteNextItemsInput {
  userId: string;
  sessionId: string;
  count: number;
  /** Items the client already holds but hasn't answered yet — excluded like answered ones. */
  servedItemIds: string[];
  /** `targetMasteryFor(goalCompetencyLevel)` — routing weights topics by their gap to it. */
  targetMastery: number;
  /** Injected for deterministic tests; defaults to `Math.random`. */
  random?: () => number;
}

export interface RoutedItemIds {
  itemIds: string[];
  /** Fewer than `count` items were left — every item in scope has been served this session. */
  exhausted: boolean;
  /** Simulation Exam only — the paper points of the routed paper (`questionId` to points), so the
   *  caller can show the paper value instead of each question's own fixed points. */
  paperPoints?: Record<string, number>;
  /** Simulation Exam only: each routed paper question's original number and part (`questionId`
   *  to numbers), so the caller can label the served item. */
  paperSlots?: Record<string, { displayNumber: number; partNumber: number | null }>;
}

// `Domain` is only recorded once, on `Section` — reaching it from a Topic walks the whole chain.
// Zen Mode's two-tier routing (`item-routing.util.ts`) runs its domain tier over these 4 rows
// directly.
const TOPIC_DOMAIN_INCLUDE = {
  subsection: { include: { section: { include: { domain: true } } } },
} as const satisfies Prisma.TopicInclude;

// Same chain as a `select`, for queries that only need the Domain code.
const TOPIC_DOMAIN_SELECT = {
  subsection: { select: { section: { select: { domain: { select: { code: true } } } } } },
} as const satisfies Prisma.TopicSelect;

// Same chain again, but keeping each level's own id (and this Topic's `name`) — what
// `nearestTopicPrior` (`topic-proximity.util.ts`) needs to measure Subsection/Section distance,
// and what the diagnostic's `topicName` values are matched against.
const TOPIC_HIERARCHY_SELECT = {
  id: true,
  name: true,
  subsection: {
    select: {
      id: true,
      section: { select: { id: true, domain: { select: { code: true } } } },
    },
  },
} as const satisfies Prisma.TopicSelect;

/** `Topic` rows fetched with `TOPIC_HIERARCHY_SELECT`, as `nearestTopicPrior` needs them. */
function toHierarchyRef(topic: {
  id: string;
  subsection: { id: string; section: { id: string; domain: { code: string } } };
}): TopicHierarchyRef {
  return {
    id: topic.id,
    subsectionId: topic.subsection.id,
    sectionId: topic.subsection.section.id,
    domainCode: topic.subsection.section.domain.code as TopcitModuleCode,
  };
}

type TopicHierarchyRow = { id: string; name: string } & Parameters<typeof toHierarchyRef>[0];

/** Indexes a list of `Topic` rows (fetched with `TOPIC_HIERARCHY_SELECT`) by `"{domainCode}::
 *  {name}"`, for resolving a diagnostic response's `topicName` back to the real topic it names. */
function indexTopicsByDomainAndName(
  topics: readonly TopicHierarchyRow[],
): Map<string, TopicHierarchyRef> {
  const index = new Map<string, TopicHierarchyRef>();
  for (const topic of topics) {
    const ref = toHierarchyRef(topic);
    index.set(`${ref.domainCode}::${topic.name}`, ref);
  }
  return index;
}

/** Groups a pre-assessment's graded responses by domain and resolves each one's real syllabus
 *  topic (by exact `topicName` match, scoped to that response's own `module`) — the per-topic
 *  evidence `nearestTopicPrior` discounts by distance. A response whose `topicName` doesn't match
 *  any real topic in its module is silently skipped (defensive; shouldn't happen for valid content
 *  — `pre-assessment.schema.ts` requires `topicName`, but nothing enforces it names a real Topic). */
function toDomainMatches(
  responses: readonly GradedPreAssessmentResponse[],
  topicsByDomainAndName: Map<string, TopicHierarchyRef>,
): Map<TopcitModuleCode, DiagnosticTopicMatch[]> {
  const matches = new Map<TopcitModuleCode, DiagnosticTopicMatch[]>();
  for (const response of responses) {
    const matchedTopic = topicsByDomainAndName.get(`${response.module}::${response.topicName}`);
    if (!matchedTopic) continue;
    const list = matches.get(response.module) ?? [];
    list.push({ matchedTopic, earned: response.earned, points: response.points });
    matches.set(response.module, list);
  }
  return matches;
}

// Modes whose responses are followed by immediate feedback — the BKT learning transition applies
// after them. Mock Exam (no feedback during the attempt) doesn't qualify. TARGETED (Library
// Practice setup) does, regardless of its own check:'each'/'end' choice — it's deliberate
// practice on chosen topics either way, not a withheld-feedback exam.
const LEARNING_MODES: ReadonlySet<SessionMode> = new Set([SessionMode.ZEN, SessionMode.TARGETED]);

/** Whether a stored session `config` JSON is a Practical Playground run (`practicalOnly`). */
function isPracticalOnly(config: unknown): boolean {
  return (config as { practicalOnly?: unknown } | null)?.practicalOnly === true;
}

/** The stored TARGETED config's `timeLimitMin`/`check`, for the session header's countdown. */
function targetedConfigFields(
  config: unknown,
): Pick<PracticeSessionInfo, 'timeLimitMin' | 'check'> {
  const stored = (config ?? {}) as { timeLimitMin?: unknown; check?: unknown };
  return {
    ...(typeof stored.timeLimitMin === 'number' ? { timeLimitMin: stored.timeLimitMin } : {}),
    ...(stored.check === 'each' || stored.check === 'end' ? { check: stored.check } : {}),
  };
}

/**
 * Whether a stored session `config` JSON marks a TOPCIT Simulation Exam attempt (a string
 * `simulationExamId`). Such attempts are study activity but never mastery or answer-stat evidence.
 */
export function isSimulationConfig(config: unknown): config is { simulationExamId: string } {
  return typeof (config as { simulationExamId?: unknown } | null)?.simulationExamId === 'string';
}

/**
 * Prisma `where` for "this session is NOT a Simulation Exam attempt". A JSON-path `NOT (...)`
 * would also drop sessions whose `config` is NULL or lacks the key (SQL three-valued logic), so it
 * is written positively instead: the extracted path IS NULL (`equals: DbNull`) — true for a NULL
 * `config` (ZEN/MOCK_EXAM) and for a config without `simulationExamId`. Checked against Postgres.
 */
export const NOT_SIMULATION_SESSION: Prisma.PracticeSessionWhereInput = {
  config: { path: ['simulationExamId'], equals: Prisma.DbNull },
};

/**
 * Prisma `where` narrowing a session count to the session's own numbering series: a Simulation
 * Exam is numbered among simulation sessions (positive form: the `simulationExamId` path is NOT
 * NULL), a Practical Playground run among Playground runs, a plain Targeted "Practice Session"
 * among Targeted sessions that are neither, and Zen/Mock Exam among their whole mode.
 */
export function sessionSeriesWhere(
  mode: SessionMode,
  config: unknown,
): Prisma.PracticeSessionWhereInput {
  if (mode !== SessionMode.TARGETED) return {};
  if (isSimulationConfig(config)) {
    return { config: { path: ['simulationExamId'], not: Prisma.DbNull } };
  }
  if (isPracticalOnly(config)) return { config: { path: ['practicalOnly'], equals: true } };
  return {
    AND: [
      NOT_SIMULATION_SESSION,
      {
        OR: [
          { config: { path: ['practicalOnly'], equals: Prisma.DbNull } },
          { config: { path: ['practicalOnly'], equals: false } },
        ],
      },
    ],
  };
}

/** `ContentBankItemType`/`LibraryQuestionType` → `QuestionType` — the same mapping
 *  `ContentBankService`'s (private) `fromContentBankItemType` makes, duplicated here in miniature
 *  rather than importing across modules (progress-sync has no other content-bank dependency). */
function itemTypeFor(type: ContentBankItemType): QuestionType {
  switch (type) {
    case 'multiple-choice':
      return QuestionType.MULTIPLE_CHOICE;
    case 'short-answer':
      return QuestionType.SHORT_ANSWER;
    case 'description':
      return QuestionType.DESCRIPTIVE;
    case 'critical-thinking':
      return QuestionType.CRITICAL_THINKING;
  }
}

/**
 * Loads each topic's gradable responses in answer order as BKT observations. `QuestionResponse`
 * has no `topicId` — scoped through the question. Every graded response counts toward mastery
 * (there's no `countsTowardMastery` column — the old column was always written `true`, so this
 * matches actual prior behavior exactly), filtered to a definite `isCorrect` only.
 */
async function loadTopicObservations(
  tx: Prisma.TransactionClient,
  userId: string,
  topicIds: string[],
  options?: { modes?: SessionMode[] },
): Promise<Map<string, BktObservation[]>> {
  const rows = await tx.questionResponse.findMany({
    where: {
      userId,
      question: { topicId: { in: topicIds } },
      isCorrect: { not: null },
      // Simulation Exam attempts are never mastery evidence — see `NOT_SIMULATION_SESSION`.
      session: {
        ...NOT_SIMULATION_SESSION,
        ...(options?.modes ? { mode: { in: options.modes } } : {}),
      },
    },
    orderBy: { recordedAt: 'asc' },
    select: {
      isCorrect: true,
      pointsAwarded: true,
      maxPoints: true,
      question: { select: { topicId: true, type: true } },
      session: { select: { mode: true } },
    },
  });

  const byTopicId = new Map<string, BktObservation[]>();
  for (const row of rows) {
    if (row.isCorrect === null) continue;
    const bucket = byTopicId.get(row.question.topicId) ?? [];
    const isRubricType =
      row.question.type === QuestionType.DESCRIPTIVE ||
      row.question.type === QuestionType.CRITICAL_THINKING;
    bucket.push({
      // Rubric items are partial-credit: derive pass/fail from the score, not the full-marks flag.
      isCorrect:
        isRubricType && row.pointsAwarded !== null && row.maxPoints !== null
          ? isRubricPass(Number(row.pointsAwarded), row.maxPoints)
          : row.isCorrect,
      // Typed/constructed answers can't be picked by chance from a visible list.
      guess:
        row.question.type === QuestionType.MULTIPLE_CHOICE ? BKT_GUESS : BKT_GUESS_SHORT_ANSWER,
      isLearningOpportunity: LEARNING_MODES.has(row.session.mode),
    });
    byTopicId.set(row.question.topicId, bucket);
  }
  return byTopicId;
}

/** Reads `DiagnosticResult.domainScores` (`PreAssessmentDomainScore[]`) defensively. */
function readDomainScores(
  value: Prisma.JsonValue,
): Map<string, { earned: number; possible: number }> {
  const scores = new Map<string, { earned: number; possible: number }>();
  if (!Array.isArray(value)) return scores;
  for (const entry of value) {
    if (
      entry !== null &&
      typeof entry === 'object' &&
      !Array.isArray(entry) &&
      typeof entry.code === 'string' &&
      typeof entry.earned === 'number' &&
      typeof entry.possible === 'number'
    ) {
      scores.set(entry.code, { earned: entry.earned, possible: entry.possible });
    }
  }
  return scores;
}

/** `DiagnosticResult.domainScores` as the typed list the pre-assessment API returns. */
function toDomainScoreList(value: Prisma.JsonValue): PreAssessmentDomainScore[] {
  return [...readDomainScores(value)].map(([code, score]) => ({
    code: code as TopcitModuleCode,
    earned: score.earned,
    possible: score.possible,
  }));
}

/** Reads `DiagnosticResult.responses` (`GradedPreAssessmentResponse[]`) defensively, dropping any
 * malformed entry. */
function toGradedResponseList(value: Prisma.JsonValue): GradedPreAssessmentResponse[] {
  if (!Array.isArray(value)) return [];
  const responses: GradedPreAssessmentResponse[] = [];
  for (const entry of value) {
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const { questionId, choice, timeMs, earned, points, module, topicName } = entry;
    const validChoice = choice === null || choice === 'idk' || typeof choice === 'number';
    if (
      typeof questionId === 'string' &&
      validChoice &&
      typeof timeMs === 'number' &&
      typeof earned === 'number' &&
      typeof points === 'number' &&
      typeof module === 'string' &&
      typeof topicName === 'string'
    ) {
      responses.push({
        questionId,
        choice,
        timeMs,
        earned,
        points,
        module: module as TopcitModuleCode,
        topicName,
      });
    }
  }
  return responses;
}

/**
 * @description Each topic's BKT starting point: the nearest tested topic's own diagnostic result,
 * discounted by distance (`nearestTopicPrior`), falling back to its domain's pre-assessment score
 * (`diagnosticPrior`) when nothing nearby was tested — or `BKT_PRIOR_L0` for a student without a
 * `DiagnosticResult` at all. Needs every `Topic`'s hierarchy (not just `topicIds`) because a
 * requested topic's nearest match can be a topic outside that list.
 */
async function loadTopicPriors(
  tx: Prisma.TransactionClient,
  userId: string,
  topicIds: string[],
): Promise<Map<string, number>> {
  const priors = new Map(topicIds.map((topicId) => [topicId, BKT_PRIOR_L0]));
  if (topicIds.length === 0) return priors;

  const result = await tx.diagnosticResult.findUnique({
    where: { userId },
    select: { domainScores: true, responses: true },
  });
  if (!result) return priors;

  const scores = readDomainScores(result.domainScores);
  const requestedIds = new Set(topicIds);
  const topics = await tx.topic.findMany({ select: TOPIC_HIERARCHY_SELECT });
  const topicsByDomainAndName = indexTopicsByDomainAndName(topics);
  const matchesByDomain = toDomainMatches(
    toGradedResponseList(result.responses),
    topicsByDomainAndName,
  );

  for (const topic of topics) {
    if (!requestedIds.has(topic.id)) continue;
    const ref = toHierarchyRef(topic);
    const score = scores.get(ref.domainCode);
    if (!score) continue;
    const domainBlanketPrior = diagnosticPrior(score.earned, score.possible);
    const matches = matchesByDomain.get(ref.domainCode) ?? [];
    priors.set(topic.id, nearestTopicPrior(ref, matches, domainBlanketPrior));
  }
  return priors;
}

/** "7 Day Streak" widget data — shared by the Student dashboard's `StreakHeatmapCard` and the
 * Profile header's stat row. */
export interface StudyActivitySummary {
  currentStreakDays: number;
  activeDaysThisWeek: number;
  /** Lifetime count of completed sessions, any mode — backs the Profile header's "Sessions" stat. */
  completedSessionCount: number;
  /** 7 weeks (oldest → newest) of 7 days (Mon → Sun), intensity 0–3. */
  heatmap: number[][];
  /** `false` until the student has at least one completed session, ever. */
  hasData: boolean;
}

// How far back to look for streak/heatmap purposes. Comfortably past any realistic pilot-length
// streak (NFR target: single pilot cohort, not multi-year usage) without scanning the whole table.
const STREAK_LOOKBACK_DAYS = 400;
const HEATMAP_WEEKS = 7;
const DAYS_PER_WEEK = 7;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Comfortably longer than any realistic single Zen/Targeted session, so the scheduled sweep
// (`PracticeSessionCleanupTask`) never abandons a session someone is still actively on.
export const STALE_SESSION_HOURS = 6;

/** Monday-start weekday index (0 = Monday … 6 = Sunday) for a UTC-anchored calendar date. */
/** Plain average — `0` for an empty list rather than `NaN`, since every caller only hits that
 *  case when a domain truly has no measured topics yet. */
function average(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function mondayIndex(anchor: Date): number {
  return (anchor.getUTCDay() + 6) % 7;
}

/** Parses a `YYYY-MM-DD` study-day key into a UTC-midnight anchor usable for calendar-day
 * arithmetic (never a real instant — see `study-day.util.ts`). */
function anchorFromDayKey(dayKey: string): Date {
  const parts = dayKey.split('-').map(Number);
  const year = parts[0] ?? 0;
  const month = parts[1] ?? 1;
  const day = parts[2] ?? 1;
  return new Date(Date.UTC(year, month - 1, day));
}

@Injectable()
export class ProgressSyncService {
  constructor(private readonly prisma: PrismaService) {}

  getModuleStatus(): ModuleStatus {
    return { module: 'progress-sync', ready: true };
  }

  /**
   * @description Computes the Study Streak widget's data for one student: current consecutive-day
   * streak, active days in the current calendar week, lifetime completed-session count, and a
   * 7×7 heatmap. A day counts only if the student completed (`status: SUBMITTED`) at least one
   * `PracticeSession`, any mode — starting a session isn't enough.
   */
  async getStudyActivitySummary(userId: string): Promise<StudyActivitySummary> {
    const now = new Date();
    const lookbackStart = new Date(now.getTime() - STREAK_LOOKBACK_DAYS * MS_PER_DAY);

    const [recentCompletions, completedSessionCount] = await Promise.all([
      this.prisma.practiceSession.findMany({
        where: {
          userId,
          status: SessionStatus.SUBMITTED,
          completedAt: { gte: lookbackStart },
        },
        select: { completedAt: true },
      }),
      this.prisma.practiceSession.count({
        where: { userId, status: SessionStatus.SUBMITTED },
      }),
    ]);

    const countByDayKey = new Map<string, number>();
    for (const { completedAt } of recentCompletions) {
      if (!completedAt) continue;
      const dayKey = toStudyDayKey(completedAt);
      countByDayKey.set(dayKey, (countByDayKey.get(dayKey) ?? 0) + 1);
    }

    return {
      currentStreakDays: computeCurrentStreak(now, countByDayKey),
      activeDaysThisWeek: computeActiveDaysThisWeek(now, countByDayKey),
      completedSessionCount,
      heatmap: buildHeatmap(now, countByDayKey),
      hasData: completedSessionCount > 0,
    };
  }

  /**
   * @description The Simulation Exams a student can start: only an exam whose every paper slot is
   * published (a complete paper). An exam with an unpublished slot, or no slots, is left out, so
   * the list is empty until the paper is fully approved.
   */
  async listAvailableSimulationExams(): Promise<
    {
      id: string;
      name: string;
      itemCount: number;
      numberedQuestionCount: number;
      totalPoints: number;
    }[]
  > {
    const exams = await this.prisma.simulationExam.findMany({
      orderBy: { createdAt: 'asc' },
      select: { id: true, name: true, _count: { select: { items: true } } },
    });
    const available: {
      id: string;
      name: string;
      itemCount: number;
      numberedQuestionCount: number;
      totalPoints: number;
    }[] = [];
    for (const exam of exams) {
      const paper = await loadSimulationPaper(this.prisma, exam.id);
      if (paper.length === 0 || paper.length !== exam._count.items) continue;
      available.push({
        id: exam.id,
        name: exam.name,
        itemCount: paper.length,
        numberedQuestionCount: numberedQuestionCount(paper),
        totalPoints: paperTotalPoints(paper),
      });
    }
    return available;
  }

  /**
   * @description Starts a new practice session for `userId`. `config` (the Library Practice
   * setup's `PracticeConfig`) is required for TARGETED and forbidden for every other mode —
   * rejected rather than silently stored (the DB's `practice_sessions_config_scoped` CHECK
   * constraint backstops this at the schema level too).
   */
  async startSession(
    userId: string,
    mode: SessionMode,
    config?: PracticeConfig,
  ): Promise<PracticeSession> {
    if (mode !== SessionMode.TARGETED && config) {
      throw new BadRequestException('config is only valid for TARGETED sessions');
    }
    if (mode === SessionMode.TARGETED && !config) {
      throw new BadRequestException('TARGETED sessions need a config');
    }
    let storedConfig = config;
    if (config?.simulationExamId) {
      if (config.practicalOnly) {
        throw new BadRequestException('A simulation exam cannot be a Practical Playground run');
      }
      const paper = await loadSimulationPaper(this.prisma, config.simulationExamId);
      if (paper.length === 0) {
        throw new BadRequestException('No simulation exam is available yet');
      }
      // A half-published paper would end early, so it is refused until every slot is published.
      const slotCount = await this.prisma.simulationExamItem.count({
        where: { examId: config.simulationExamId },
      });
      if (paper.length !== slotCount) {
        throw new BadRequestException('No simulation exam is available yet');
      }
      // The paper is fixed: the session's length is always the paper's, whatever the client sent.
      // Only the validated simulation fields are kept, so a crafted body can't leave junk in
      // `domain`/`subtopicIds`/`types` for later readers of the stored config.
      storedConfig = {
        domain: '',
        subtopicIds: [],
        types: [],
        count: paper.length,
        timeLimitMin: config.timeLimitMin,
        check: config.check,
        simulationExamId: config.simulationExamId,
      };
      return this.createSimulationSession(userId, mode, storedConfig);
    }
    if (config?.practicalOnly) {
      const practicalCount = await this.prisma.question.count({
        where: { ...POOL_QUESTION_FILTER, practicalKind: { not: null } },
      });
      if (practicalCount === 0) {
        throw new BadRequestException('No practical questions are available yet');
      }
    }

    return this.prisma.practiceSession.create({
      data: {
        userId,
        mode,
        config: storedConfig ? (storedConfig as unknown as Prisma.InputJsonValue) : undefined,
      },
    });
  }

  /**
   * Creates a Simulation Exam attempt unless the student already has one open. The check and the
   * insert run under a per-student advisory lock (the same mechanism as Mock Exam's one-open rule)
   * so two simultaneous starts can't both succeed.
   */
  private async createSimulationSession(
    userId: string,
    mode: SessionMode,
    config: PracticeConfig,
  ): Promise<PracticeSession> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`sim-start:${userId}`}))`;
      const open = await tx.practiceSession.findFirst({
        where: {
          userId,
          mode: SessionMode.TARGETED,
          status: SessionStatus.IN_PROGRESS,
          config: { path: ['simulationExamId'], not: Prisma.DbNull },
        },
        select: { id: true },
      });
      if (open) {
        throw new ConflictException('You already have a simulation attempt in progress');
      }
      return tx.practiceSession.create({
        data: { userId, mode, config: config as unknown as Prisma.InputJsonValue },
      });
    });
  } /**
   * @description Bulk-flips every student's stale `IN_PROGRESS` ZEN/TARGETED sessions to
   * `ABANDONED` — the real scheduled-job replacement for the old per-`startSession` lazy sweep
   * (removed as collateral damage of the questions-schema rewrite; see `docs/TO-RESOLVE.md` #24).
   * Never touches MOCK_EXAM: an expired attempt is auto-submitted and graded by `mock-exam/`'s
   * `finalizeExpiredAttempts` instead, since it already used the week's attempt and must be
   * scored, not discarded. Called on a timer by `PracticeSessionCleanupTask`, not from any
   * request path, so it never blocks a student-facing response.
   *
   * Simulation Exam attempts are swept on their own clock: a timed one whose limit has passed is
   * SUBMITTED (completed and scored, never abandoned); an untimed one is a long sitting a student
   * resumes, so it survives for days (`isSimulationAttemptStale`) before being abandoned.
   */
  async sweepAbandonedSessions(): Promise<number> {
    const staleThreshold = new Date(Date.now() - STALE_SESSION_HOURS * 60 * 60 * 1000);
    const { count } = await this.prisma.practiceSession.updateMany({
      where: {
        status: SessionStatus.IN_PROGRESS,
        startedAt: { lt: staleThreshold },
        mode: { not: SessionMode.MOCK_EXAM },
        ...NOT_SIMULATION_SESSION,
      },
      data: { status: SessionStatus.ABANDONED },
    });

    const simulations = await this.prisma.practiceSession.findMany({
      where: {
        status: SessionStatus.IN_PROGRESS,
        mode: SessionMode.TARGETED,
        config: { path: ['simulationExamId'], not: Prisma.DbNull },
      },
      select: { id: true, userId: true, startedAt: true, config: true },
    });

    // A timed attempt that ran out is SUBMITTED and scored (its answers and unopened questions
    // count), exactly as Mock Exam's `finalizeExpiredAttempts` does, never discarded.
    let swept = count;
    for (const row of simulations) {
      if (!isSimulationTimeUp(row.config, row.startedAt, SIMULATION_TIME_GRACE_SECONDS)) continue;
      try {
        await this.completeSession(row.userId, row.id, []);
        swept += 1;
      } catch {
        // Raced with the student's own submit, or a transient failure: the next hourly run retries.
      }
    }

    const abandonIds = simulations
      .filter((row) => isSimulationAttemptStale(row.config, row.startedAt))
      .map((row) => row.id);
    if (abandonIds.length === 0) return swept;
    const simulationSwept = await this.prisma.practiceSession.updateMany({
      where: { id: { in: abandonIds }, status: SessionStatus.IN_PROGRESS },
      data: { status: SessionStatus.ABANDONED },
    });
    return swept + simulationSwept.count;
  }

  /**
   * @description The student's open (`IN_PROGRESS`) Simulation Exam attempt, newest first, with
   * how many questions are answered out of the paper; `null` when there is none. Lets the Review
   * card and options page offer "Resume attempt" instead of silently starting another.
   */
  async getOpenSimulationSession(userId: string): Promise<{
    id: string;
    simulationExamId: string;
    startedAt: Date;
    timeLimitMin: number;
    check: 'each' | 'end';
    answeredCount: number;
    totalCount: number;
    answeredNumberCount: number;
    partialNumberCount: number;
    numberedQuestionCount: number;
  } | null> {
    const open = await this.prisma.practiceSession.findMany({
      where: {
        userId,
        mode: SessionMode.TARGETED,
        status: SessionStatus.IN_PROGRESS,
        config: { path: ['simulationExamId'], not: Prisma.DbNull },
      },
      orderBy: { startedAt: 'desc' },
      take: 1,
    });
    const session = open[0];
    if (!session || !isSimulationConfig(session.config)) return null;
    const config = session.config as unknown as {
      simulationExamId: string;
      timeLimitMin?: number;
      check?: 'each' | 'end';
    };
    const [paper, responses] = await Promise.all([
      loadSimulationPaper(this.prisma, config.simulationExamId),
      this.prisma.questionResponse.findMany({
        where: { sessionId: session.id },
        select: { questionId: true },
      }),
    ]);
    const numbers = countAnsweredNumbers(
      paper,
      new Set(responses.map((response) => response.questionId)),
    );
    return {
      id: session.id,
      simulationExamId: config.simulationExamId,
      startedAt: session.startedAt,
      timeLimitMin: config.timeLimitMin ?? 0,
      check: config.check === 'end' ? 'end' : 'each',
      answeredCount: responses.length,
      totalCount: paper.length,
      answeredNumberCount: numbers.answered,
      partialNumberCount: numbers.partial,
      numberedQuestionCount: numberedQuestionCount(paper),
    };
  }

  /**
   * @description What reopening an in-progress Simulation Exam needs, owner-only: the paper order,
   * the paper points, and the student's own saved answers. Deliberately selects only
   * `questionId` + `responsePayload` — never correctness, points or any key — so a `check: 'end'`
   * attempt cannot leak through this read. (For `check: 'each'` the caller adds the feedback the
   * student already saw.) 404 for another student's session, 400 if it is not an in-progress
   * Simulation Exam attempt.
   */
  async getSimulationResumeBase(
    userId: string,
    sessionId: string,
  ): Promise<{
    check: 'each' | 'end';
    paperOrder: string[];
    paperPoints: Map<string, number>;
    paperSlots: { questionId: string; displayNumber: number; partNumber: number | null }[];
    answers: { questionId: string; responsePayload: unknown }[];
  }> {
    const session = await this.loadOwnedSimulationSession(userId, sessionId);
    if (session.status !== SessionStatus.IN_PROGRESS) {
      throw new BadRequestException('Session is not in progress');
    }
    const config = session.config as unknown as { simulationExamId: string; check?: string };
    const [paper, answers] = await Promise.all([
      loadSimulationPaper(this.prisma, config.simulationExamId),
      this.prisma.questionResponse.findMany({
        where: { sessionId },
        select: { questionId: true, responsePayload: true },
      }),
    ]);
    const order = new Map(paper.map((slot, index) => [slot.questionId, index]));
    return {
      check: config.check === 'end' ? 'end' : 'each',
      paperOrder: paper.map((slot) => slot.questionId),
      paperPoints: paperPointsById(paper),
      paperSlots: paper.map((slot) => ({
        questionId: slot.questionId,
        displayNumber: slot.displayNumber,
        partNumber: slot.partNumber,
      })),
      answers: [...answers].sort(
        (a, b) => (order.get(a.questionId) ?? 0) - (order.get(b.questionId) ?? 0),
      ),
    };
  }

  /**
   * @description "Start over": abandons the student's own in-progress Simulation Exam attempt (no
   * results, no streak credit) so a fresh one can start. 404 for another student's session or a
   * session that is not a Simulation Exam attempt; a no-op if it is already closed.
   */
  async abandonSimulationSession(userId: string, sessionId: string): Promise<void> {
    await this.loadOwnedSimulationSession(userId, sessionId);
    await this.prisma.practiceSession.updateMany({
      where: { id: sessionId, userId, status: SessionStatus.IN_PROGRESS },
      data: { status: SessionStatus.ABANDONED },
    });
  }

  /** Owner-checked load of a Simulation Exam session; anything else reads as not found/bad. */
  private async loadOwnedSimulationSession(
    userId: string,
    sessionId: string,
  ): Promise<PracticeSession> {
    const session = await this.prisma.practiceSession.findUnique({ where: { id: sessionId } });
    if (!session || session.userId !== userId) {
      throw new NotFoundException('Practice session not found');
    }
    if (!isSimulationConfig(session.config)) {
      throw new NotFoundException('Practice session not found');
    }
    return session;
  }

  /**
   * @description Marks a practice session completed, scoped to its owner so one student can
   * never complete another's session, and to `IN_PROGRESS` so a duplicate/retried complete call
   * (e.g. a race between two exit paths) can't silently re-arm an already-`SUBMITTED` session and
   * shift which calendar day it counts toward. Throws `NotFoundException` (never a raw Prisma
   * error) if no matching in-progress session exists for this user — callers already treat
   * completion as best-effort, so this is a safe no-op from their perspective.
   *
   * Also writes one `MasterySnapshot` per topic the session moved, so the Study Profile Radar and
   * Knowledge Map trend have a per-session history point — once per session rather than once per
   * answer, which would bloat the table without adding a meaningful trend point.
   *
   * `viewedItemIds` replaces the session's `servedItemIds` with exactly the items the client says
   * it actually displayed, unioned with every answered item (answered always counts, even if the
   * client failed to report it as viewed). This is what trims the Results page's max-points total
   * down to viewed questions only — anything only prefetched into lookahead and never opened
   * drops out instead of still counting as a 0-point "unanswered" question.
   */
  async completeSession(
    userId: string,
    sessionId: string,
    viewedItemIds: string[] = [],
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const completedAt = new Date();
      const { count } = await tx.practiceSession.updateMany({
        where: { id: sessionId, userId, status: SessionStatus.IN_PROGRESS },
        data: { status: SessionStatus.SUBMITTED, completedAt },
      });
      if (count === 0) {
        throw new NotFoundException('Practice session not found');
      }

      const allResponses = await tx.questionResponse.findMany({
        where: { sessionId },
        select: { questionId: true },
      });
      // A Simulation Exam attempt covers the whole fixed paper, so every paper question counts as
      // served: one never opened still shows in Results (as skipped, at 0 points).
      const sessionRow = await tx.practiceSession.findUnique({
        where: { id: sessionId },
        select: { config: true },
      });
      const paperIds = isSimulationConfig(sessionRow?.config)
        ? (await loadSimulationPaper(tx, sessionRow.config.simulationExamId)).map(
            (slot) => slot.questionId,
          )
        : [];
      const servedItemIds = [
        ...new Set([
          ...paperIds,
          ...viewedItemIds,
          ...allResponses.map((response) => response.questionId),
        ]),
      ];
      await tx.practiceSession.update({ where: { id: sessionId }, data: { servedItemIds } });

      // A Simulation Exam attempt never moves mastery, so it leaves no Radar/Knowledge Map trend
      // point either — it still completes (and counts as study activity) above.
      const completed = await tx.practiceSession.findFirst({
        where: { id: sessionId, ...NOT_SIMULATION_SESSION },
        select: { id: true },
      });
      if (!completed) return;

      const responses = await tx.questionResponse.findMany({
        where: { sessionId, isCorrect: { not: null } },
        select: { question: { select: { topicId: true } } },
      });
      const topicIds = [...new Set(responses.map((response) => response.question.topicId))];
      if (topicIds.length === 0) return;

      const estimates = await tx.masteryEstimate.findMany({
        where: { userId, topicId: { in: topicIds } },
        select: { topicId: true, estimate: true },
      });
      await tx.masterySnapshot.createMany({
        data: estimates.map(({ topicId, estimate }) => ({
          userId,
          sessionId,
          topicId,
          estimate,
          isBaseline: false,
          recordedAt: completedAt,
        })),
      });
    });
  }

  /**
   * @description Closes a graded Mock Exam in one transaction: records every answered item as a
   * `QuestionResponse` (MCQ/short-answer ones as mastery evidence — no learning transition, since
   * a Mock Exam gives no feedback during the attempt), recomputes each touched topic's estimate
   * from its full history, snapshots it, and marks the session submitted with its percentage
   * score. This is what re-ranks the Study Roadmap after a Mock Exam (SRS UC-3.3).
   * @param outerTx - Run inside the caller's transaction instead of opening one.
   */
  async recordMockExamResponses(
    input: MockExamSubmission,
    outerTx?: Prisma.TransactionClient,
  ): Promise<void> {
    // Joins the caller's transaction when given one, so mock-exam/ can write its report in the
    // same commit as the responses — a submitted session never exists without its report.
    const run = async (tx: Prisma.TransactionClient): Promise<void> => {
      const completedAt = new Date();
      const { count } = await tx.practiceSession.updateMany({
        where: {
          id: input.sessionId,
          userId: input.userId,
          mode: SessionMode.MOCK_EXAM,
          status: SessionStatus.IN_PROGRESS,
        },
        data: { status: SessionStatus.SUBMITTED, completedAt, scorePercent: input.scorePercent },
      });
      if (count === 0) {
        throw new ConflictException('This Mock Exam was already submitted');
      }

      const start = completedAt.getTime();
      await tx.questionResponse.createMany({
        data: input.responses.map((response, index) => ({
          sessionId: input.sessionId,
          userId: input.userId,
          questionId: response.questionId,
          isCorrect: response.isCorrect,
          responsePayload: response.responsePayload as Prisma.InputJsonValue,
          pointsAwarded: response.pointsAwarded,
          maxPoints: response.maxPoints,
          recordedAt: new Date(start + index),
        })),
      });

      const topicIds = [
        ...new Set(
          input.responses
            .filter((response) => response.isCorrect !== null)
            .map((response) => response.topicId),
        ),
      ].sort();
      for (const topicId of topicIds) {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`mastery:${input.userId}:${topicId}`}))`;
      }

      const observationsByTopicId = await loadTopicObservations(tx, input.userId, topicIds);
      const priors = await loadTopicPriors(tx, input.userId, topicIds);
      for (const topicId of topicIds) {
        const observations = observationsByTopicId.get(topicId) ?? [];
        const estimate = computeMasteryEstimate(observations, priors.get(topicId) ?? BKT_PRIOR_L0);
        const observationCount = observations.length;
        await tx.masteryEstimate.upsert({
          where: { userId_topicId: { userId: input.userId, topicId } },
          create: {
            userId: input.userId,
            topicId,
            estimate,
            observationCount,
            lastComputedAt: completedAt,
          },
          update: { estimate, observationCount, lastComputedAt: completedAt },
        });
        await tx.masterySnapshot.create({
          data: {
            userId: input.userId,
            sessionId: input.sessionId,
            topicId,
            estimate,
            isBaseline: false,
            recordedAt: completedAt,
          },
        });
      }
    };
    if (outerTx) await run(outerTx);
    else await this.prisma.$transaction(run);
  }

  /** This student's answers since `since` (any mode), optionally before `until` — the dashboard's
   *  Weekly Progress card and last week's summary notification. `graded` excludes
   *  ungraded/self-assessed responses, so accuracy only counts real grades. */
  async getAnswerStatsSince(userId: string, since: Date, until?: Date): Promise<AnswerStats> {
    const recordedAt = until ? { gte: since, lt: until } : { gte: since };
    // Simulation Exam answers stay out of the weekly stats (they are not practice).
    const notSimulation = { session: NOT_SIMULATION_SESSION };
    const [answered, graded, correct] = await Promise.all([
      this.prisma.questionResponse.count({ where: { userId, recordedAt, ...notSimulation } }),
      this.prisma.questionResponse.count({
        where: { userId, recordedAt, isCorrect: { not: null }, ...notSimulation },
      }),
      this.prisma.questionResponse.count({
        where: { userId, recordedAt, isCorrect: true, ...notSimulation },
      }),
    ]);
    return { answered, graded, correct };
  }

  /** When this student last completed a session (any mode), or `null`. */
  async getLastCompletedSessionAt(userId: string): Promise<Date | null> {
    const session = await this.prisma.practiceSession.findFirst({
      where: { userId, status: SessionStatus.SUBMITTED, completedAt: { not: null } },
      orderBy: { completedAt: 'desc' },
      select: { completedAt: true },
    });
    return session?.completedAt ?? null;
  }

  /**
   * @description When each response since `since` was stored ungraded (an AI rubric step failed,
   * so no score was guessed) — platform-wide and aggregate-only, for the admin's grading failure
   * notification. Capped, since only the per-day count is shown. `gradingDetail` was removed from
   * the schema, so `isCorrect: null` is the proxy now — every gradable type is server-graded, so
   * a null `isCorrect` only ever means grading failed.
   */
  async listUngradedResponseTimesSince(since: Date): Promise<Date[]> {
    const rows = await this.prisma.questionResponse.findMany({
      where: { recordedAt: { gte: since }, isCorrect: null },
      select: { recordedAt: true },
      take: 1000,
    });
    return rows.map((row) => row.recordedAt);
  }

  /**
   * @description Platform-wide, aggregate-only practice activity for the Admin dashboard — counts
   * across all students, never one student's data (individual practice data stays out of Admin
   * analytics outside consented pilot contexts).
   * @param weekStart - Start of the current study week (`startOfStudyWeek`).
   */
  async getPlatformActivity(weekStart: Date): Promise<PlatformActivity> {
    const weekEnd = new Date(weekStart.getTime() + 7 * MS_PER_DAY);
    const [weekSessions, completedSessions, sessionStudents, masteryStudents, mockExamsThisWeek] =
      await Promise.all([
        this.prisma.practiceSession.findMany({
          where: { startedAt: { gte: weekStart, lt: weekEnd } },
          select: { userId: true, startedAt: true },
        }),
        this.prisma.practiceSession.count({ where: { status: SessionStatus.SUBMITTED } }),
        this.prisma.practiceSession.findMany({
          where: { status: SessionStatus.SUBMITTED },
          distinct: ['userId'],
          select: { userId: true },
        }),
        this.prisma.masteryEstimate.findMany({
          where: { observationCount: { gt: 0 } },
          distinct: ['userId'],
          select: { userId: true },
        }),
        this.prisma.practiceSession.count({
          where: {
            mode: SessionMode.MOCK_EXAM,
            status: SessionStatus.SUBMITTED,
            completedAt: { gte: weekStart, lt: weekEnd },
          },
        }),
      ]);

    const sessionsByDay = Array.from({ length: 7 }, () => 0);
    for (const session of weekSessions) {
      const dayIndex = Math.floor((session.startedAt.getTime() - weekStart.getTime()) / MS_PER_DAY);
      if (dayIndex >= 0 && dayIndex < 7) sessionsByDay[dayIndex]! += 1;
    }

    return {
      activeStudentsThisWeek: new Set(weekSessions.map((session) => session.userId)).size,
      sessionsByDay,
      completedSessions,
      studentsWithCompletedSessions: sessionStudents.length,
      studentsWithMastery: masteryStudents.length,
      mockExamsSubmittedThisWeek: mockExamsThisWeek,
    };
  }

  /**
   * @description Where students are weak and strong across the whole cohort, for the Admin
   * dashboard: each module's and topic's Weak / Building / Strong split, from answer-backed
   * estimates of Student accounts only. Aggregate-only like `getPlatformActivity`: no per-student
   * data leaves Progress Sync, and a split stays hidden until enough students are behind it (see
   * `buildCohortMastery`).
   */
  async getCohortMastery(): Promise<CohortMastery> {
    const [rows, topics, domains] = await Promise.all([
      this.prisma.masteryEstimate.findMany({
        where: { observationCount: { gt: 0 }, user: { role: Role.STUDENT } },
        select: { userId: true, topicId: true, estimate: true },
      }),
      this.prisma.topic.findMany({
        orderBy: { id: 'asc' },
        select: {
          id: true,
          code: true,
          name: true,
          subsection: { select: { section: { select: { domain: { select: { code: true } } } } } },
        },
      }),
      this.prisma.domain.findMany({
        orderBy: { id: 'asc' },
        select: { code: true, name: true },
      }),
    ]);

    return buildCohortMastery(
      rows,
      topics.map((topic) => ({
        id: topic.id,
        code: topic.code,
        name: topic.name,
        moduleCode: topic.subsection.section.domain.code,
      })),
      domains,
    );
  }

  /** Every mastery snapshot this student has, oldest first — the Study Profile Radar's history. */
  async getMasterySnapshots(userId: string): Promise<StoredMasterySnapshot[]> {
    return this.prisma.masterySnapshot.findMany({
      where: { userId },
      orderBy: { recordedAt: 'asc' },
      select: { topicId: true, estimate: true, isBaseline: true, recordedAt: true },
    });
  }

  /**
   * @description The student's most recently completed Zen and Mock Exam sessions, newest first,
   * each with its answer counts — the Practice page's Recent Sessions list.
   */
  async getRecentSessions(userId: string, limit: number): Promise<RecentSessionInfo[]> {
    const sessions = await this.prisma.practiceSession.findMany({
      where: {
        userId,
        status: SessionStatus.SUBMITTED,
        mode: { in: [SessionMode.ZEN, SessionMode.MOCK_EXAM, SessionMode.TARGETED] },
      },
      orderBy: { completedAt: 'desc' },
      take: limit,
      select: {
        id: true,
        mode: true,
        completedAt: true,
        startedAt: true,
        config: true,
        servedItemIds: true,
        mockExamReport: { select: { projectedScore: true, answeredCount: true } },
      },
    });
    if (sessions.length === 0) return [];

    const topicIdsBySession = new Map<string, string[]>();
    for (const session of sessions) {
      if (session.mode !== SessionMode.TARGETED) continue;
      const ids = (session.config as { subtopicIds?: unknown } | null)?.subtopicIds;
      if (Array.isArray(ids)) {
        topicIdsBySession.set(
          session.id,
          ids.filter((id): id is string => typeof id === 'string'),
        );
      }
    }
    const topicNameById = new Map<string, string>();
    const allTopicIds = [...new Set([...topicIdsBySession.values()].flat())];
    if (allTopicIds.length > 0) {
      const topics = await this.prisma.topic.findMany({
        where: { id: { in: allTopicIds } },
        select: { id: true, name: true },
      });
      for (const topic of topics) topicNameById.set(topic.id, topic.name);
    }

    const counts = await this.prisma.questionResponse.groupBy({
      by: ['sessionId', 'isCorrect'],
      where: { sessionId: { in: sessions.map((session) => session.id) } },
      _count: { _all: true },
    });
    const tally = new Map<string, { answered: number; graded: number; correct: number }>();
    for (const row of counts) {
      const entry = tally.get(row.sessionId) ?? { answered: 0, graded: 0, correct: 0 };
      entry.answered += row._count._all;
      if (row.isCorrect !== null) entry.graded += row._count._all;
      if (row.isCorrect === true) entry.correct += row._count._all;
      tally.set(row.sessionId, entry);
    }

    const responseRows = await this.prisma.questionResponse.findMany({
      where: { sessionId: { in: sessions.map((session) => session.id) } },
      select: {
        sessionId: true,
        questionId: true,
        isCorrect: true,
        pointsAwarded: true,
        maxPoints: true,
      },
    });
    const points = new Map<string, { earned: number; possible: number }>();
    const answeredIdsBySession = new Map<string, Set<string>>();
    for (const row of responseRows) {
      const entry = points.get(row.sessionId) ?? { earned: 0, possible: 0 };
      entry.earned += Number(row.pointsAwarded ?? 0);
      // A response the AI rubric couldn't grade (`isCorrect: null` — Description/Critical
      // Thinking only) drops its `maxPoints` out of `possible` too, same rule as the Results
      // page's total (`student/session-result.util.ts`'s `buildSessionResultItems`) — it never
      // earned a verdict, so it shouldn't silently count against the score like a miss would.
      if (row.isCorrect !== null) entry.possible += row.maxPoints ?? 0;
      points.set(row.sessionId, entry);
      const ids = answeredIdsBySession.get(row.sessionId) ?? new Set<string>();
      ids.add(row.questionId);
      answeredIdsBySession.set(row.sessionId, ids);
    }

    // Viewed-but-skipped items (`servedItemIds`, finalized by `completeSession`, but never
    // answered) still count their full points toward `possible` — same rule as the Results page's
    // max-points total (`student/session-result.util.ts`'s `buildSessionResultItems`).
    const skippedIdsBySession = new Map<string, string[]>();
    const allSkippedIds = new Set<string>();
    for (const session of sessions) {
      const answeredIds = answeredIdsBySession.get(session.id) ?? new Set<string>();
      const skipped = [...new Set(session.servedItemIds)].filter((id) => !answeredIds.has(id));
      if (skipped.length === 0) continue;
      skippedIdsBySession.set(session.id, skipped);
      for (const id of skipped) allSkippedIds.add(id);
    }
    if (allSkippedIds.size > 0) {
      const skippedQuestions = await this.prisma.question.findMany({
        where: { id: { in: [...allSkippedIds] } },
        select: { id: true, type: true, criticalThinkingScore: true },
      });
      const maxPointsById = new Map(
        skippedQuestions.map((question) => [question.id, skippedQuestionMaxPoints(question)]),
      );
      // A Simulation Exam's skipped questions are worth their paper points, not the fixed
      // per-type value.
      const examIdBySession = new Map(
        sessions.flatMap((session) =>
          isSimulationConfig(session.config)
            ? [[session.id, session.config.simulationExamId] as const]
            : [],
        ),
      );
      const paperPointsByExam = new Map<string, Map<string, number>>();
      for (const examId of new Set(
        [...skippedIdsBySession.keys()].flatMap((id) => examIdBySession.get(id) ?? []),
      )) {
        paperPointsByExam.set(
          examId,
          paperPointsById(await loadSimulationPaper(this.prisma, examId)),
        );
      }
      for (const [sessionId, skippedIds] of skippedIdsBySession) {
        const entry = points.get(sessionId) ?? { earned: 0, possible: 0 };
        const examId = examIdBySession.get(sessionId);
        const paperPoints = examId ? paperPointsByExam.get(examId) : undefined;
        for (const id of skippedIds) {
          entry.possible += paperPoints?.get(id) ?? maxPointsById.get(id) ?? 0;
        }
        points.set(sessionId, entry);
      }
    }

    const sessionNumbers = new Map<string, number>();
    await Promise.all(
      sessions
        .filter(
          (session) =>
            session.mode !== SessionMode.TARGETED ||
            isPracticalOnly(session.config) ||
            isSimulationConfig(session.config),
        )
        .map(async (session) => {
          const sessionNumber = await this.prisma.practiceSession.count({
            where: {
              userId,
              mode: session.mode,
              ...sessionSeriesWhere(session.mode, session.config),
              startedAt: { lte: session.startedAt },
            },
          });
          sessionNumbers.set(session.id, sessionNumber);
        }),
    );

    const paperTotalByExam = new Map<string, number>();
    const paperByExam = new Map<string, SimulationPaperItem[]>();
    for (const examId of new Set(
      sessions.flatMap((session) =>
        isSimulationConfig(session.config) ? [session.config.simulationExamId] : [],
      ),
    )) {
      const paper = await loadSimulationPaper(this.prisma, examId);
      paperByExam.set(examId, paper);
      paperTotalByExam.set(examId, paperTotalPoints(paper));
    }

    return sessions.map((session) => ({
      id: session.id,
      mode: session.mode,
      completedAt: session.completedAt ?? session.startedAt,
      ...(isSimulationConfig(session.config)
        ? {
            simulation: true,
            paperTotalPoints: paperTotalByExam.get(session.config.simulationExamId),
            answeredNumberCount: countAnsweredNumbers(
              paperByExam.get(session.config.simulationExamId) ?? [],
              answeredIdsBySession.get(session.id) ?? new Set<string>(),
            ).answered,
          }
        : {}),
      sessionNumber: sessionNumbers.get(session.id) ?? null,
      practicalOnly: session.mode === SessionMode.TARGETED && isPracticalOnly(session.config),
      targetedTopicNames: (topicIdsBySession.get(session.id) ?? []).flatMap((id) => {
        const name = topicNameById.get(id);
        return name ? [name] : [];
      }),
      projectedScore: session.mockExamReport?.projectedScore ?? null,
      points: points.get(session.id) ?? null,
      ...(tally.get(session.id) ?? { answered: 0, graded: 0, correct: 0 }),
      ...(session.mockExamReport ? { answered: session.mockExamReport.answeredCount } : {}),
    }));
  }

  /** Whether the student completed a Zen session since `since` — drives the Zen "Recommended" tag. */
  async hasCompletedSessionSince(userId: string, mode: SessionMode, since: Date): Promise<boolean> {
    const count = await this.prisma.practiceSession.count({
      where: { userId, mode, status: SessionStatus.SUBMITTED, completedAt: { gte: since } },
    });
    return count > 0;
  }

  /** Every topic estimate this student has — the Study Roadmap's ranking input. */
  async getMasteryEstimates(userId: string): Promise<StoredMasteryEstimate[]> {
    return this.prisma.masteryEstimate.findMany({
      where: { userId },
      select: { topicId: true, estimate: true, observationCount: true, lastComputedAt: true },
    });
  }

  /**
   * @description Practice-only mastery per topic — Zen/Targeted evidence only, deliberately
   * excluding Mock Exam responses. Backs the Dashboard/Progress "Rough Practice Progress"
   * indicator, kept separate from the stored, all-modes `MasteryEstimate` every other mastery
   * display reads (Knowledge Map, Study Radar, Library, Roadmap, cohort mastery) — a pure
   * on-the-fly recompute over `loadTopicObservations`'s mode-filtered query, nothing persisted.
   */
  async getPracticeOnlyMasteryEstimates(
    userId: string,
    topicIds: string[],
  ): Promise<Map<string, number>> {
    if (topicIds.length === 0) return new Map();
    const [priors, observations] = await Promise.all([
      loadTopicPriors(this.prisma, userId, topicIds),
      loadTopicObservations(this.prisma, userId, topicIds, {
        modes: [SessionMode.ZEN, SessionMode.TARGETED],
      }),
    ]);
    const result = new Map<string, number>();
    for (const topicId of topicIds) {
      const prior = priors.get(topicId) ?? BKT_PRIOR_L0;
      result.set(topicId, computeMasteryEstimate(observations.get(topicId) ?? [], prior));
    }
    return result;
  }

  /**
   * @description Which of `topicIds` this student has answered a question for today
   * (`STUDY_DAY_TIME_ZONE`), any mode — the Study Plan Day panel's "Completed" badge. Replaces
   * the old Study-Area-scoped check (that mode, and `PracticeSession.topicId`, are both gone from
   * the schema) with a plain "answered something in this topic today" signal.
   */
  async getTopicsCompletedToday(
    userId: string,
    topicIds: string[],
    now: Date,
  ): Promise<Set<string>> {
    if (topicIds.length === 0) return new Set();
    const responses = await this.prisma.questionResponse.findMany({
      where: {
        userId,
        recordedAt: { gte: startOfStudyDay(now) },
        question: { topicId: { in: topicIds } },
        session: NOT_SIMULATION_SESSION,
      },
      select: { question: { select: { topicId: true } } },
    });
    return new Set(responses.map((response) => response.question.topicId));
  }

  /** Distinct items this student has answered per topic, any mode — the Study Plan's
   *  "questions completed". Distinct by item, so re-answering an item doesn't inflate it. */
  async getAnsweredItemCountsByTopic(userId: string): Promise<Map<string, number>> {
    const answered = await this.prisma.questionResponse.findMany({
      where: { userId, session: NOT_SIMULATION_SESSION },
      distinct: ['questionId'],
      select: { question: { select: { topicId: true } } },
    });
    const counts = new Map<string, number>();
    for (const { question } of answered) {
      counts.set(question.topicId, (counts.get(question.topicId) ?? 0) + 1);
    }
    return counts;
  }

  /** This student's most recent `isCorrect` per item, any mode — the Library's "last result" dot
   *  (Standards §6.16). `orderBy` + `distinct` together keep only the latest row per item. */
  async getLatestResultByItem(userId: string): Promise<Map<string, boolean | null>> {
    const latest = await this.prisma.questionResponse.findMany({
      where: { userId },
      orderBy: { recordedAt: 'desc' },
      distinct: ['questionId'],
      select: { questionId: true, isCorrect: true },
    });
    return new Map(latest.map((response) => [response.questionId, response.isCorrect]));
  }

  /** `getLatestResultByItem`, scoped to a handful of items (e.g. one Library page) instead of the
   *  student's whole response history — the Library's per-topic question pages use this so paging
   *  through a Topic never pulls more than that page's own "last result" dots. */
  async getLatestResultByItems(
    userId: string,
    itemIds: string[],
  ): Promise<Map<string, boolean | null>> {
    if (itemIds.length === 0) return new Map();
    const latest = await this.prisma.questionResponse.findMany({
      where: { userId, questionId: { in: itemIds } },
      orderBy: { recordedAt: 'desc' },
      distinct: ['questionId'],
      select: { questionId: true, isCorrect: true },
    });
    return new Map(latest.map((response) => [response.questionId, response.isCorrect]));
  }

  /**
   * @description Guards a Zen/Targeted answer before it's graded — run first so an invalid
   * submission never spends an AI call. The session must be this student's, in progress, and a
   * practice mode (Mock Exam withholds feedback and is out of this flow — design rule #5).
   */
  async assertPracticeSessionOpen(userId: string, sessionId: string): Promise<PracticeSession> {
    return this.loadOpenPracticeSession(userId, sessionId);
  }

  /** The session's identity for the practice header — title source, ordinal, and status — plus
   *  the items already answered in it, so a reloaded page can restore its progress. */
  async getPracticeSessionSummary(userId: string, sessionId: string): Promise<PracticeSessionInfo> {
    const session = await this.prisma.practiceSession.findUnique({ where: { id: sessionId } });
    if (!session || session.userId !== userId) {
      throw new NotFoundException('Practice session not found');
    }
    const practicalOnly = session.mode === SessionMode.TARGETED && isPracticalOnly(session.config);
    const [sessionNumber, answered] = await Promise.all([
      this.prisma.practiceSession.count({
        where: {
          userId,
          mode: session.mode,
          ...sessionSeriesWhere(session.mode, session.config),
          startedAt: { lte: session.startedAt },
        },
      }),
      this.prisma.questionResponse.findMany({
        where: { sessionId },
        orderBy: { recordedAt: 'asc' },
        select: { questionId: true },
      }),
    ]);
    return {
      id: session.id,
      mode: session.mode,
      status: session.status,
      sessionNumber,
      practicalOnly,
      answeredItemIds: answered.map((row) => row.questionId),
      startedAt: session.startedAt,
      ...(session.mode === SessionMode.TARGETED ? targetedConfigFields(session.config) : {}),
      ...(isSimulationConfig(session.config)
        ? {
            simulationExamId: session.config.simulationExamId,
            paperTotalPoints: paperTotalPoints(
              await loadSimulationPaper(this.prisma, session.config.simulationExamId),
            ),
          }
        : {}),
    };
  }

  /** Every item a session gave the student, with everything `student/session-result.util.ts`
   *  needs to build the Results Questions card — content-bank specific parsing (answer keys,
   *  readable rendering) happens there, this is just the raw rows. Ordered by `servedItemIds`
   *  (serve order), skipped items included with `answered: false`; any answered item missing from
   *  that list (sessions from before it existed) follows in answer order. Owner-checked the same
   *  way `getPracticeSessionSummary` is. */
  async getSessionResponseDetails(
    userId: string,
    sessionId: string,
  ): Promise<SessionResponseDetail[]> {
    const session = await this.prisma.practiceSession.findUnique({ where: { id: sessionId } });
    if (!session || session.userId !== userId) {
      throw new NotFoundException('Practice session not found');
    }

    // The Results page's "domain" is `Domain` (M1–M4) — same level `TOPIC_DOMAIN_SELECT`
    // resolves, but this needs `name` too, which that constant doesn't select.
    const questionSelect = {
      type: true,
      criticalThinkingScore: true,
      practicalKind: true,
      questionText: true,
      aiExplanationText: true,
      mcqOption: { select: { options: true, correctAnswer: true } },
      modelAnswer: { select: { modelText: true, modelDiagramXml: true } },
      topic: {
        select: {
          id: true,
          name: true,
          subsection: {
            select: { section: { select: { domain: { select: { code: true, name: true } } } } },
          },
        },
      },
    } as const;

    const rows = await this.prisma.questionResponse.findMany({
      where: { sessionId },
      orderBy: { recordedAt: 'asc' },
      select: {
        questionId: true,
        isCorrect: true,
        pointsAwarded: true,
        maxPoints: true,
        responsePayload: true,
        question: { select: questionSelect },
      },
    });

    type QuestionRow = (typeof rows)[number]['question'];
    const questionFields = (questionId: string, question: QuestionRow) => ({
      questionId,
      type: question.type,
      criticalThinkingScore: question.criticalThinkingScore,
      practicalKind: question.practicalKind,
      question: question.questionText,
      aiExplanationText: question.aiExplanationText,
      mcqOption: question.mcqOption,
      modelAnswer: question.modelAnswer,
      domainCode: question.topic.subsection.section.domain.code,
      domainName: question.topic.subsection.section.domain.name,
      topicId: question.topic.id,
      topicName: question.topic.name,
    });

    const answered: SessionResponseDetail[] = rows.map((row) => ({
      ...questionFields(row.questionId, row.question),
      answered: true,
      isCorrect: row.isCorrect,
      pointsAwarded: row.pointsAwarded === null ? null : Number(row.pointsAwarded),
      maxPoints: row.maxPoints,
      responsePayload: row.responsePayload,
    }));

    const answeredById = new Map(answered.map((detail) => [detail.questionId, detail]));
    // A Mock Exam doesn't track `servedItemIds`: its paper is fixed, so the review lists every
    // slot in paper order — questions left blank included — instead of only the answered ones.
    // A Simulation Exam is a fixed paper too: the whole paper in `position` order, unopened
    // questions included (they count as skipped, at 0 of their paper points).
    const paper = isSimulationConfig(session.config)
      ? await loadSimulationPaper(this.prisma, session.config.simulationExamId)
      : null;
    const paperPoints = paper ? paperPointsById(paper) : null;
    const paperNumbers = paper ? paperNumbersById(paper) : null;
    let servedIds: string[];
    if (paper) {
      servedIds = paper.map((slot) => slot.questionId);
    } else if (session.mode === SessionMode.MOCK_EXAM) {
      servedIds = (
        await this.prisma.mockExamItem.findMany({
          where: { sessionId },
          orderBy: { position: 'asc' },
          select: { questionId: true },
        })
      ).map((slot) => slot.questionId);
    } else {
      servedIds = [...new Set(session.servedItemIds)];
    }
    const skippedIds = servedIds.filter((questionId) => !answeredById.has(questionId));
    const skippedQuestions = skippedIds.length
      ? await this.prisma.question.findMany({
          where: { id: { in: skippedIds } },
          select: { id: true, ...questionSelect },
        })
      : [];
    const skippedById = new Map(skippedQuestions.map((question) => [question.id, question]));

    const ordered: SessionResponseDetail[] = servedIds.flatMap((questionId) => {
      const detail = answeredById.get(questionId);
      if (detail) return [detail];
      const question = skippedById.get(questionId);
      if (!question) return [];
      return [
        {
          ...questionFields(questionId, question),
          answered: false,
          isCorrect: null,
          pointsAwarded: null,
          maxPoints: paperPoints?.get(questionId) ?? null,
          responsePayload: null,
        },
      ];
    });
    const servedSet = new Set(servedIds);
    const all = [...ordered, ...answered.filter((detail) => !servedSet.has(detail.questionId))];
    // A Simulation Exam row also carries its original question number and part.
    return paperNumbers
      ? all.map((detail) => ({ ...detail, ...paperNumbers.get(detail.questionId) }))
      : all;
  }

  /**
   * @description Appends items `next-items` just handed out to the session's `servedItemIds`
   * (skipping any already there) — provisional bookkeeping only. `completeSession` overwrites this
   * field with the client's actual viewed-items report before Results reads it, so a lookahead
   * item the student never opened before exiting doesn't linger here as a 0-point "unanswered"
   * question.
   */
  async recordServedItems(userId: string, sessionId: string, itemIds: string[]): Promise<void> {
    if (itemIds.length === 0) return;
    const session = await this.prisma.practiceSession.findUnique({
      where: { id: sessionId },
      select: { userId: true, servedItemIds: true },
    });
    if (!session || session.userId !== userId) {
      throw new NotFoundException('Practice session not found');
    }
    const known = new Set(session.servedItemIds);
    const added = [...new Set(itemIds)].filter((itemId) => !known.has(itemId));
    if (added.length === 0) return;
    await this.prisma.practiceSession.update({
      where: { id: sessionId },
      data: { servedItemIds: { push: added } },
    });
  }

  /**
   * @description Per-topic mastery change for a TARGETED session's Results, one row per topic
   * the Practice setup chose (`config.subtopicIds`, in that order), same rule as `getSessionDomainDeltas`: `from` is the
   * latest snapshot before the session started (0 if none), `to` the one this session wrote. A
   * topic the session never touched is `inSession: false`, with its current estimate as both.
   */
  async getSessionTopicDeltas(userId: string, sessionId: string): Promise<SessionTopicDeltaRow[]> {
    const session = await this.prisma.practiceSession.findUnique({ where: { id: sessionId } });
    if (!session || session.userId !== userId) {
      throw new NotFoundException('Practice session not found');
    }
    const config = session.config as { subtopicIds?: unknown } | null;
    const topicIds = Array.isArray(config?.subtopicIds)
      ? config.subtopicIds.filter((id): id is string => typeof id === 'string')
      : [];
    if (topicIds.length === 0) return [];

    const [topics, ownSnapshots, estimates] = await Promise.all([
      this.prisma.topic.findMany({
        where: { id: { in: topicIds } },
        select: { id: true, name: true },
      }),
      this.prisma.masterySnapshot.findMany({
        where: { userId, sessionId, topicId: { in: topicIds } },
        select: { topicId: true, estimate: true },
      }),
      this.prisma.masteryEstimate.findMany({
        where: { userId, topicId: { in: topicIds } },
        select: { topicId: true, estimate: true },
      }),
    ]);
    const nameById = new Map(topics.map((topic) => [topic.id, topic.name]));
    const toByTopicId = new Map(ownSnapshots.map((row) => [row.topicId, row.estimate]));
    const currentByTopicId = new Map(estimates.map((row) => [row.topicId, row.estimate]));

    return Promise.all(
      topicIds
        .filter((topicId) => nameById.has(topicId))
        .map(async (topicId): Promise<SessionTopicDeltaRow> => {
          const name = nameById.get(topicId) ?? '';
          const to = toByTopicId.get(topicId);
          if (to === undefined) {
            const current = (currentByTopicId.get(topicId) ?? 0) * 100;
            return { topicId, name, from: current, to: current, inSession: false };
          }
          const prior = await this.prisma.masterySnapshot.findFirst({
            where: { userId, topicId, recordedAt: { lt: session.startedAt } },
            orderBy: { recordedAt: 'desc' },
            select: { estimate: true },
          });
          return {
            topicId,
            name,
            from: (prior?.estimate ?? 0) * 100,
            to: to * 100,
            inSession: true,
          };
        }),
    );
  }

  /**
   * @description This session's per-domain mastery change, for the Results "This session" card
   * (Standards §6.18). `from` is the most recent `MasterySnapshot` recorded for that Topic
   * strictly before the session started (0 if the topic was never snapshotted before — i.e. this
   * was its first-ever evidence); `to` is the snapshot `completeSession` wrote for this session.
   * Every other domain (no item answered in this session) is included too, `inSession: false`,
   * using its current `MasteryEstimate` for both `from` and `to` — the Results page shows these
   * muted, last, as "Not in this session".
   */
  async getSessionDomainDeltas(
    userId: string,
    sessionId: string,
  ): Promise<SessionDomainDeltaRow[]> {
    const session = await this.prisma.practiceSession.findUnique({ where: { id: sessionId } });
    if (!session || session.userId !== userId) {
      throw new NotFoundException('Practice session not found');
    }

    const [ownSnapshots, domains] = await Promise.all([
      this.prisma.masterySnapshot.findMany({
        where: { userId, sessionId },
        select: { topicId: true, estimate: true },
      }),
      this.prisma.domain.findMany({
        orderBy: { id: 'asc' },
        select: {
          id: true,
          code: true,
          name: true,
          sections: {
            select: {
              subsections: { select: { topics: { select: { id: true } } } },
            },
          },
        },
      }),
    ]);

    const touchedTopicIds = ownSnapshots.map((row) => row.topicId);
    const priorSnapshots = await Promise.all(
      touchedTopicIds.map((topicId) =>
        this.prisma.masterySnapshot.findFirst({
          where: { userId, topicId, recordedAt: { lt: session.startedAt } },
          orderBy: { recordedAt: 'desc' },
          select: { estimate: true },
        }),
      ),
    );
    const toByTopicId = new Map(ownSnapshots.map((row) => [row.topicId, row.estimate]));
    const fromByTopicId = new Map(
      touchedTopicIds.map((topicId, index) => [topicId, priorSnapshots[index]?.estimate ?? 0]),
    );

    const touchedDomainIds = new Set<number>();
    const results: SessionDomainDeltaRow[] = [];
    for (const domain of domains) {
      const topicIds = domain.sections.flatMap((section) =>
        section.subsections.flatMap((subsection) => subsection.topics.map((topic) => topic.id)),
      );
      const touched = topicIds.filter((topicId) => toByTopicId.has(topicId));
      if (touched.length === 0) continue;
      touchedDomainIds.add(domain.id);
      results.push({
        code: domain.code,
        name: domain.name,
        from: average(touched.map((topicId) => fromByTopicId.get(topicId) ?? 0)) * 100,
        to: average(touched.map((topicId) => toByTopicId.get(topicId) ?? 0)) * 100,
        inSession: true,
      });
    }

    const untouchedDomains = domains.filter((domain) => !touchedDomainIds.has(domain.id));
    if (untouchedDomains.length > 0) {
      const untouchedTopicIds = untouchedDomains.flatMap((domain) =>
        domain.sections.flatMap((section) =>
          section.subsections.flatMap((subsection) => subsection.topics.map((topic) => topic.id)),
        ),
      );
      const estimates = await this.prisma.masteryEstimate.findMany({
        where: { userId, topicId: { in: untouchedTopicIds } },
        select: { topicId: true, estimate: true },
      });
      const estimateByTopicId = new Map(estimates.map((row) => [row.topicId, row.estimate]));
      for (const domain of untouchedDomains) {
        const topicIds = domain.sections.flatMap((section) =>
          section.subsections.flatMap((subsection) => subsection.topics.map((topic) => topic.id)),
        );
        const known = topicIds.filter((topicId) => estimateByTopicId.has(topicId));
        const pct =
          known.length > 0
            ? average(known.map((topicId) => estimateByTopicId.get(topicId)!)) * 100
            : 0;
        results.push({
          code: domain.code,
          name: domain.name,
          from: pct,
          to: pct,
          inSession: false,
        });
      }
    }

    return results;
  }

  /**
   * @description Routes the next `count` items for an open Zen session (`pickNextItems` —
   * two-tier domain+topic routing). Stateless across calls: the session's own answered items plus
   * the client's served-but-unanswered ids (`servedItemIds`) are excluded and count toward type
   * rotation, so reloading or fetching ahead never repeats an item within the session.
   */
  async routeNextItemIds(input: RouteNextItemsInput): Promise<RoutedItemIds> {
    const session = await this.loadOpenPracticeSession(input.userId, input.sessionId);
    if (session.mode === SessionMode.TARGETED) {
      return this.routeTargetedItemIds(session, input);
    }

    const [items, answeredInSession, lastAnswered, estimates] = await Promise.all([
      this.prisma.question.findMany({
        // CRITICAL_THINKING used to be excluded here (Zen's type rotation ran over the other three
        // `QuestionType`s only) — reinstated per the 2026-11-06 decision (`CLOSED_DECISIONS.md`)
        // reversing that exclusion; it now rotates through `ROUTING_ITEM_TYPES` like every other
        // type. Mock Exam's own paper-type weighting is unaffected and still has no slot for it.
        where: POOL_QUESTION_FILTER,
        select: {
          id: true,
          topicId: true,
          type: true,
          topic: { select: TOPIC_DOMAIN_SELECT },
        },
      }),
      this.prisma.questionResponse.findMany({
        where: { sessionId: input.sessionId },
        select: { questionId: true },
      }),
      this.prisma.questionResponse.groupBy({
        by: ['questionId'],
        where: { userId: input.userId },
        _max: { recordedAt: true },
      }),
      this.getMasteryEstimates(input.userId),
    ]);

    const candidates: RoutingCandidate[] = items.map((item) => ({
      id: item.id,
      topicId: item.topicId,
      domainCode: item.topic.subsection.section.domain.code,
      type: toRoutingItemType(item.type),
    }));
    const typeById = new Map(candidates.map((candidate) => [candidate.id, candidate.type]));

    const excludedItemIds = new Set([
      ...answeredInSession.map((row) => row.questionId),
      ...input.servedItemIds,
    ]);
    const servedCountByType = new Map<RoutingItemType, number>();
    for (const itemId of excludedItemIds) {
      const type = typeById.get(itemId);
      if (type) servedCountByType.set(type, (servedCountByType.get(type) ?? 0) + 1);
    }

    const picked = pickNextItems(
      candidates,
      {
        estimateByTopicId: new Map(estimates.map((row) => [row.topicId, row.estimate])),
        targetMastery: input.targetMastery,
        excludedItemIds,
        servedCountByType,
        lastAnsweredAtByItemId: new Map(
          lastAnswered.flatMap((row) =>
            row._max.recordedAt ? [[row.questionId, row._max.recordedAt] as const] : [],
          ),
        ),
        now: new Date(),
        random: input.random ?? Math.random,
      },
      'zen',
      input.count,
    );

    return { itemIds: picked.map((item) => item.id), exhausted: picked.length < input.count };
  }

  /**
   * @description The TARGETED counterpart to the adaptive branch above: a fixed pool drawn from
   * the session's stored `PracticeConfig` (`subtopicIds`/`types`), in creation order, capped at
   * `config.count` items total for the whole session — not just this batch. `servedItemIds`/
   * already-answered items are excluded the same way the adaptive path excludes them, so
   * `ensureLookahead`'s repeated calls never repeat or overrun the configured count.
   */
  private async routeTargetedItemIds(
    session: PracticeSession,
    input: RouteNextItemsInput,
  ): Promise<RoutedItemIds> {
    if (isSimulationConfig(session.config)) return this.routeSimulationItemIds(session, input);
    const config = session.config as unknown as PracticeConfig;

    const [answeredInSession, items] = await Promise.all([
      this.prisma.questionResponse.findMany({
        where: { sessionId: input.sessionId },
        select: { questionId: true },
      }),
      this.prisma.question.findMany({
        // Practical Playground draws from every published practical item — it has no topic or
        // type picker, so an empty `subtopicIds` must not produce an empty pool.
        where: config.practicalOnly
          ? { ...POOL_QUESTION_FILTER, practicalKind: { not: null } }
          : {
              ...POOL_QUESTION_FILTER,
              topicId: { in: config.subtopicIds },
              ...(config.types.length > 0 ? { type: { in: config.types.map(itemTypeFor) } } : {}),
            },
        select: {
          id: true,
          practicalKind: true,
          modelAnswer: { select: { modelText: true } },
        },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    const excludedItemIds = new Set([
      ...answeredInSession.map((row) => row.questionId),
      ...input.servedItemIds,
    ]);
    const remainingTowardConfig = Math.max(0, config.count - excludedItemIds.size);
    const pool = items
      .filter((item) => !excludedItemIds.has(item.id))
      .map((item) => ({
        id: item.id,
        codeBlank: isCodeBlankItem(item.practicalKind, item.modelAnswer?.modelText),
      }));
    // Every Practical Playground run includes a fill-in-the-blank code item when the bank has one.
    const available = config.practicalOnly
      ? withCodeBlankFirst(
          pool,
          excludedItemIds,
          new Set(
            items
              .filter((item) => isCodeBlankItem(item.practicalKind, item.modelAnswer?.modelText))
              .map((item) => item.id),
          ),
          input.random ?? Math.random,
        )
      : pool;
    const take = Math.min(input.count, remainingTowardConfig, available.length);

    return {
      itemIds: available.slice(0, take).map((item) => item.id),
      exhausted: take < input.count,
    };
  }

  /**
   * @description The Simulation Exam counterpart of the targeted branch: the fixed paper in
   * `position` order, minus anything answered in the session or already served to the client.
   * No pool filter or topic/type scoping applies (simulation questions are excluded from every
   * pool by design), but only published paper slots are ever served (`loadSimulationPaper`): a
   * slot whose question is not published is skipped, so a half-imported paper just ends early
   * (`exhausted: true`) rather than serving a draft. Also returns the paper points so the caller
   * can show them.
   */
  private async routeSimulationItemIds(
    session: PracticeSession,
    input: RouteNextItemsInput,
  ): Promise<RoutedItemIds> {
    const { simulationExamId } = session.config as unknown as { simulationExamId: string };
    const [answeredInSession, paper] = await Promise.all([
      this.prisma.questionResponse.findMany({
        where: { sessionId: input.sessionId },
        select: { questionId: true },
      }),
      loadSimulationPaper(this.prisma, simulationExamId),
    ]);
    const excludedItemIds = new Set([
      ...answeredInSession.map((row) => row.questionId),
      ...input.servedItemIds,
    ]);
    const remaining = paper.filter((slot) => !excludedItemIds.has(slot.questionId));
    const take = Math.min(input.count, remaining.length);
    return {
      itemIds: remaining.slice(0, take).map((slot) => slot.questionId),
      exhausted: take < input.count,
      paperPoints: Object.fromEntries(paper.map((slot) => [slot.questionId, slot.points])),
      paperSlots: Object.fromEntries(paperNumbersById(paper)),
    };
  }

  /**
   * @description The paper points a Simulation Exam session scores `questionId` at, or `null` for
   * any other session (the question's own fixed points apply). A question that is not on the
   * session's paper is rejected, so an attempt can't be padded with off-paper answers; and a paper
   * question is rejected inside any non-simulation session.
   */
  async getPaperPoints(config: unknown, questionId: string): Promise<number | null> {
    if (!isSimulationConfig(config)) {
      // A paper question is never answerable or revealable outside its own attempt, or its key
      // and a mastery move would leak into Zen/Targeted.
      const onPaper = await this.prisma.simulationExamItem.findFirst({
        where: { questionId },
        select: { id: true },
      });
      if (onPaper) {
        throw new BadRequestException(
          'This question is only available inside the TOPCIT Simulation Exam',
        );
      }
      return null;
    }
    const slot = await this.prisma.simulationExamItem.findFirst({
      where: { examId: config.simulationExamId, questionId },
      select: { points: true },
    });
    if (!slot) throw new BadRequestException('This question is not on the simulation paper');
    return slot.points;
  }

  /** Owner + in-progress + practice-mode check shared by every Zen/Targeted operation. TARGETED
   *  (the Library's Practice setup) reuses this same routing/response pipeline rather than a
   *  forked one — see `routeNextItemIds`'s TARGETED branch. */
  private async loadOpenPracticeSession(
    userId: string,
    sessionId: string,
  ): Promise<PracticeSession> {
    const session = await this.prisma.practiceSession.findUnique({ where: { id: sessionId } });
    if (!session || session.userId !== userId) {
      throw new NotFoundException('Practice session not found');
    }
    if (session.mode !== SessionMode.ZEN && session.mode !== SessionMode.TARGETED) {
      throw new BadRequestException('Only Zen Mode and Targeted sessions accept practice answers');
    }
    if (session.status !== SessionStatus.IN_PROGRESS) {
      throw new BadRequestException('Session is not in progress');
    }
    // A timed Simulation Exam stops taking answers, reveals and new items once the limit (plus a
    // short grace) has passed. `completeSession` does not come through here, so the host can
    // still submit at expiry.
    if (isSimulationTimeUp(session.config, session.startedAt, SIMULATION_TIME_GRACE_SECONDS)) {
      throw new ConflictException('The time limit for this attempt has passed');
    }
    return session;
  }

  /**
   * @description Records one server-graded Zen/Targeted response, then — if it was gradable —
   * recomputes that topic's estimate from its full history with the BKT learning transition
   * applied after each practice response. The session is re-checked inside the transaction, so a
   * response can't land on a session completed mid-grading.
   *
   * A per-(student, topic) advisory lock serializes concurrent recomputes: without it, two
   * answers on the same topic committing together could each fold a history missing the other's
   * row, leaving a stale estimate as the last write.
   *
   * @returns The topic's updated estimate, or `null` when this response doesn't move mastery
   * (ungraded, or part of a Simulation Exam attempt).
   */
  async recordPracticeResponse(input: PracticeResponseInput): Promise<TopicMasteryResult | null> {
    return this.prisma.$transaction(async (tx) => {
      const session = await tx.practiceSession.findFirst({
        where: { id: input.sessionId, userId: input.userId, status: SessionStatus.IN_PROGRESS },
        select: { id: true, config: true },
      });
      if (!session) {
        throw new BadRequestException('Session is not in progress');
      }
      // A Simulation Exam attempt records its answers but never moves mastery.
      const isSimulation = isSimulationConfig(session.config);

      // One answer per item per session — a double-submit or an answer after a reveal-as-miss
      // must not record twice (or let a peeked answer count as correct). Serialized per
      // (session, item) so two concurrent submits can't both pass the check.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`response:${input.sessionId}:${input.questionId}`}))`;
      const existing = await tx.questionResponse.findFirst({
        where: { sessionId: input.sessionId, questionId: input.questionId },
        select: { id: true },
      });
      if (existing) {
        throw new ConflictException('This item was already answered in this session');
      }

      const movesMastery = input.isCorrect !== null && !isSimulation;
      if (movesMastery) {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`mastery:${input.userId}:${input.topicId}`}))`;
      }

      await tx.questionResponse.create({
        data: {
          sessionId: input.sessionId,
          userId: input.userId,
          questionId: input.questionId,
          isCorrect: input.isCorrect,
          responsePayload: input.responsePayload as Prisma.InputJsonValue,
          pointsAwarded: input.pointsAwarded,
          maxPoints: input.maxPoints,
        },
      });

      if (!movesMastery) return null;

      const observations =
        (await loadTopicObservations(tx, input.userId, [input.topicId])).get(input.topicId) ?? [];
      const prior =
        (await loadTopicPriors(tx, input.userId, [input.topicId])).get(input.topicId) ??
        BKT_PRIOR_L0;
      const estimate = computeMasteryEstimate(observations, prior);
      const observationCount = observations.length;
      const lastComputedAt = new Date();

      await tx.masteryEstimate.upsert({
        where: { userId_topicId: { userId: input.userId, topicId: input.topicId } },
        create: {
          userId: input.userId,
          topicId: input.topicId,
          estimate,
          observationCount,
          lastComputedAt,
        },
        update: { estimate, observationCount, lastComputedAt },
      });

      const topic = await tx.topic.findUniqueOrThrow({
        where: { id: input.topicId },
        include: TOPIC_DOMAIN_INCLUDE,
      });
      return {
        topicId: topic.id,
        topicName: topic.name,
        domainCode: topic.subsection.section.domain.code,
        estimate,
        observationCount,
      };
    });
  }

  /**
   * @description Stores a student's one pre-assessment result and, in the same transaction, seeds
   * mastery: every syllabus topic gets its domain's prior (`diagnosticPrior`) as a
   * `MasteryEstimate` with 0 answers, plus an `isBaseline` snapshot the Progress radar compares
   * against. A topic the student already practised is recomputed from its full history starting
   * at the new prior instead, keeping its real answer count. A second submission hits the unique
   * `userId` and becomes 409 `PRE_ASSESSMENT_ALREADY_COMPLETED`.
   */
  async recordPreAssessmentResult(
    input: PreAssessmentResultInput,
  ): Promise<StoredPreAssessmentResult> {
    const submittedAt = new Date();
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.diagnosticResult.create({
          data: {
            userId: input.userId,
            questionSetVersion: input.version,
            form: input.form,
            responses: input.responses as unknown as Prisma.InputJsonValue,
            domainScores: input.domains as unknown as Prisma.InputJsonValue,
            totalEarned: input.totalEarned,
            totalPossible: input.totalPossible,
            submittedAt,
          },
        });

        const priorByDomain = new Map(
          input.domains.map((domain) => [
            domain.code,
            diagnosticPrior(domain.earned, domain.possible),
          ]),
        );
        const topics = await tx.topic.findMany({ select: TOPIC_HIERARCHY_SELECT });
        const topicsByDomainAndName = indexTopicsByDomainAndName(topics);
        const matchesByDomain = toDomainMatches(input.responses, topicsByDomainAndName);
        const seeded = topics.flatMap((topic) => {
          const ref = toHierarchyRef(topic);
          const domainBlanketPrior = priorByDomain.get(ref.domainCode);
          if (domainBlanketPrior === undefined) return [];
          const matches = matchesByDomain.get(ref.domainCode) ?? [];
          const prior = nearestTopicPrior(ref, matches, domainBlanketPrior);
          return [{ topicId: topic.id, prior }];
        });

        const existing = await tx.masteryEstimate.findMany({
          where: { userId: input.userId },
          select: { topicId: true },
        });
        const practisedIds = new Set(existing.map((row) => row.topicId));

        await tx.masteryEstimate.createMany({
          data: seeded
            .filter((row) => !practisedIds.has(row.topicId))
            .map((row) => ({
              userId: input.userId,
              topicId: row.topicId,
              estimate: row.prior,
              observationCount: 0,
              lastComputedAt: submittedAt,
            })),
          skipDuplicates: true,
        });

        const practised = seeded.filter((row) => practisedIds.has(row.topicId));
        if (practised.length > 0) {
          const observationsByTopicId = await loadTopicObservations(
            tx,
            input.userId,
            practised.map((row) => row.topicId),
          );
          for (const row of practised) {
            const observations = observationsByTopicId.get(row.topicId) ?? [];
            await tx.masteryEstimate.update({
              where: { userId_topicId: { userId: input.userId, topicId: row.topicId } },
              data: {
                estimate: computeMasteryEstimate(observations, row.prior),
                observationCount: observations.length,
                lastComputedAt: submittedAt,
              },
            });
          }
        }

        await tx.masterySnapshot.createMany({
          data: seeded.map((row) => ({
            userId: input.userId,
            sessionId: null,
            topicId: row.topicId,
            estimate: row.prior,
            isBaseline: true,
            recordedAt: submittedAt,
          })),
        });
      }, PRE_ASSESSMENT_TRANSACTION_OPTIONS);
    } catch (error) {
      // Only a P2002 with a stored result means a second submission; any other unique clash
      // (e.g. a MasteryEstimate created concurrently) is rethrown as-is.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002' &&
        (await this.hasPreAssessmentResult(input.userId))
      ) {
        throw new ConflictException({
          statusCode: 409,
          code: 'PRE_ASSESSMENT_ALREADY_COMPLETED',
          message: 'You have already taken the pre-assessment.',
        });
      }
      throw error;
    }

    return {
      version: input.version,
      form: input.form,
      domains: input.domains,
      totalEarned: input.totalEarned,
      totalPossible: input.totalPossible,
      submittedAt,
    };
  }

  /** The student's stored pre-assessment result, or `null` if they haven't taken it. */
  async getPreAssessmentResult(userId: string): Promise<StoredPreAssessmentResult | null> {
    const row = await this.prisma.diagnosticResult.findUnique({
      where: { userId },
      select: {
        questionSetVersion: true,
        form: true,
        domainScores: true,
        totalEarned: true,
        totalPossible: true,
        submittedAt: true,
      },
    });
    if (!row) return null;
    return {
      version: row.questionSetVersion,
      form: row.form,
      domains: toDomainScoreList(row.domainScores),
      totalEarned: row.totalEarned,
      totalPossible: row.totalPossible,
      submittedAt: row.submittedAt,
    };
  }

  /** The student's stored pre-assessment answers (one per question), or `null` if they haven't
   * taken it — what the review screen is built from. */
  async getPreAssessmentResponses(userId: string): Promise<GradedPreAssessmentResponse[] | null> {
    const row = await this.prisma.diagnosticResult.findUnique({
      where: { userId },
      select: { responses: true },
    });
    return row ? toGradedResponseList(row.responses) : null;
  }

  /** Whether the student has taken the pre-assessment — the diagnostic reminder's signal. */
  async hasPreAssessmentResult(userId: string): Promise<boolean> {
    return (await this.prisma.diagnosticResult.count({ where: { userId } })) > 0;
  }
}

/** Walks backwards from today (or yesterday, if today has no completed session yet — an
 * unfinished today never zeroes a live streak) while each consecutive day is present. */
function computeCurrentStreak(now: Date, countByDayKey: Map<string, number>): number {
  const todayKey = toStudyDayKey(now);
  const startsToday = countByDayKey.has(todayKey);
  const walkStart = startsToday ? now : new Date(now.getTime() - MS_PER_DAY);

  const candidateKeys = studyDayKeysBackFrom(walkStart, STREAK_LOOKBACK_DAYS);
  let streak = 0;
  for (const key of candidateKeys) {
    if (!countByDayKey.has(key)) break;
    streak += 1;
  }
  return streak;
}

/** Counts distinct active days within the current Monday–Sunday calendar week. */
function computeActiveDaysThisWeek(now: Date, countByDayKey: Map<string, number>): number {
  const todayAnchor = anchorFromDayKey(toStudyDayKey(now));
  const mondayAnchor = new Date(todayAnchor.getTime() - mondayIndex(todayAnchor) * MS_PER_DAY);

  let activeDays = 0;
  for (let dayIndex = 0; dayIndex < DAYS_PER_WEEK; dayIndex += 1) {
    const dayAnchor = new Date(mondayAnchor.getTime() + dayIndex * MS_PER_DAY);
    const dayKey = dayAnchor.toISOString().slice(0, 10);
    if (countByDayKey.has(dayKey)) activeDays += 1;
  }
  return activeDays;
}

/** Builds the 7-week × 7-day intensity grid, oldest week first, Monday first within each week. */
function buildHeatmap(now: Date, countByDayKey: Map<string, number>): number[][] {
  const todayAnchor = anchorFromDayKey(toStudyDayKey(now));
  const currentWeekMonday = new Date(todayAnchor.getTime() - mondayIndex(todayAnchor) * MS_PER_DAY);
  const earliestMonday = new Date(
    currentWeekMonday.getTime() - (HEATMAP_WEEKS - 1) * DAYS_PER_WEEK * MS_PER_DAY,
  );

  return Array.from({ length: HEATMAP_WEEKS }, (_, weekIndex) =>
    Array.from({ length: DAYS_PER_WEEK }, (_, dayIndex) => {
      const offsetDays = weekIndex * DAYS_PER_WEEK + dayIndex;
      const dayAnchor = new Date(earliestMonday.getTime() + offsetDays * MS_PER_DAY);
      const dayKey = dayAnchor.toISOString().slice(0, 10);
      return Math.min(countByDayKey.get(dayKey) ?? 0, 3);
    }),
  );
}
