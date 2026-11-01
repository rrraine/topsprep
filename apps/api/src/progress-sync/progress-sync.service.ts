import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ItemType, SessionMode, SessionStatus, type PracticeSession, Prisma } from '@topsprep/db';
import type {
  ContentBankItemType,
  GradedPreAssessmentResponse,
  PracticeConfig,
  PreAssessmentDomainScore,
  TopcitModuleCode,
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
import {
  pickNextItems,
  toRoutingItemType,
  type RoutingCandidate,
  type RoutingItemType,
} from './item-routing.util.js';
import { startOfStudyDay, studyDayKeysBackFrom, toStudyDayKey } from './study-day.util.js';

interface ModuleStatus {
  module: string;
  ready: boolean;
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

/** One client-reported answer to a diagnostic item. `isCorrect` is client-supplied for now —
 * see the doc comment on `recordDiagnosticResponses` for why. */
export interface DiagnosticResponseInput {
  itemId: string;
  isCorrect: boolean;
}

/** The Initial Knowledge Graph Calculation's per-topic result: the BKT-computed mastery estimate
 * that now seeds the Knowledge Map for one syllabus topic. */
export interface TopicMasteryResult {
  topicId: string;
  topicCode: string;
  topicName: string;
  domainCode: string;
  estimate: number;
  observationCount: number;
}

/** One server-graded Study Area/Zen answer, ready to persist — see `recordPracticeResponse`. */
export interface PracticeResponseInput {
  userId: string;
  sessionId: string;
  itemId: string;
  /** The item's topic — the mastery estimate this response may move. */
  topicId: string;
  /** Every graded item type feeds BKT; rubric types are reduced to pass/fail by score. */
  countsTowardMastery: boolean;
  /** `null` when grading couldn't complete — recorded, but never moves mastery. */
  isCorrect: boolean | null;
  pointsAwarded: number | null;
  maxPoints: number;
  /** `PracticeItemAnswer` — stored as-is in `ItemResponse.responsePayload`. */
  responsePayload: unknown;
  /** `ItemGradingResult` — stored as-is in `ItemResponse.gradingDetail`. */
  gradingDetail: unknown;
}

/** One graded Mock Exam answer, ready to persist — see `recordMockExamResponses`. */
export interface MockExamResponseInput {
  itemId: string;
  topicId: string;
  countsTowardMastery: boolean;
  isCorrect: boolean | null;
  pointsAwarded: number | null;
  maxPoints: number;
  responsePayload: unknown;
  gradingDetail: unknown;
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
  /** Study Area only. */
  topicName: string | null;
  /** Mock Exam only. */
  projectedScore: number | null;
  answered: number;
  graded: number;
  correct: number;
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
  topicId: string | null;
  topicName: string | null;
  /** 1-based ordinal of this session among the student's sessions of the same mode. */
  sessionNumber: number;
  /** Items already answered in this session, in answer order. */
  answeredItemIds: string[];
}

/** One given item's raw data for the Results page — see `getSessionResponseDetails`. Skipped
 *  items (served but never answered) have `answered: false` and `null` for every response field. */
export interface SessionResponseDetail {
  itemId: string;
  answered: boolean;
  isCorrect: boolean | null;
  pointsAwarded: number | null;
  /** `null` only for a Diagnostic row (not possible here — Study Area/Zen/Targeted always grade
   *  against a known max). */
  maxPoints: number | null;
  responsePayload: Prisma.JsonValue;
  /** `ItemGradingResult` in @topsprep/types, or `null` on a response recorded before this column
   *  existed — the read-only detail view falls back to the summary fields above it then. */
  gradingDetail: Prisma.JsonValue | null;
  type: ItemType;
  question: string;
  explanation: string;
  contentData: Prisma.JsonValue;
  /** Area code, e.g. `M1`. */
  domainCode: string;
  /** Area name, e.g. `Software Development`. */
  domainName: string;
  topicId: string;
  topicName: string;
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
}

// `Domain` (renamed from `Area`, now the topmost syllabus level — `CompetencyDomain`, the old
// Technology/Business-Strategy axis it used to sit under, is removed) is only recorded once,
// on `Section` — reaching it from a Topic walks the whole chain. Zen Mode's two-tier routing
// (`item-routing.util.ts`) runs its domain tier over these 4 rows directly now.
const TOPIC_DOMAIN_INCLUDE = {
  subsection: { include: { section: { include: { domain: true } } } },
} as const satisfies Prisma.TopicInclude;

// Same chain as a `select`, for queries that only need the Domain code.
const TOPIC_DOMAIN_SELECT = {
  subsection: { select: { section: { select: { domain: { select: { code: true } } } } } },
} as const satisfies Prisma.TopicSelect;

// Modes whose responses are followed by immediate feedback — the BKT learning transition applies
// after them. Diagnostic (a pretest) and Mock Exam (no feedback during the attempt) don't
// qualify. TARGETED (Library Practice setup) does, regardless of its own check:'each'/'end'
// choice — it's deliberate practice on chosen subtopics either way, not a withheld-feedback exam.
const LEARNING_MODES: ReadonlySet<SessionMode> = new Set([
  SessionMode.STUDY_AREA,
  SessionMode.ZEN,
  SessionMode.TARGETED,
]);

/** `ContentBankItemType`/`LibraryQuestionType` → `ItemType` — the same mapping
 *  `ContentBankService`'s (private) `fromContentBankItemType` makes, duplicated here in miniature
 *  rather than importing across modules (progress-sync has no other content-bank dependency). */
function itemTypeFor(type: ContentBankItemType): ItemType {
  switch (type) {
    case 'multiple-choice':
      return ItemType.MULTIPLE_CHOICE;
    case 'short-answer':
      return ItemType.SHORT_ANSWER;
    case 'description':
      return ItemType.DESCRIPTIVE;
    case 'critical-thinking':
      return ItemType.CRITICAL_THINKING;
    case 'performance':
      return ItemType.PERFORMANCE;
  }
}

/**
 * Loads each topic's mastery-counting, gradable responses in answer order as BKT observations.
 * `ItemResponse` has no `topicId` (matches the documented schema) — scoped through the item.
 */
async function loadTopicObservations(
  tx: Prisma.TransactionClient,
  userId: string,
  topicIds: string[],
): Promise<Map<string, BktObservation[]>> {
  const rows = await tx.itemResponse.findMany({
    where: {
      userId,
      item: { topicId: { in: topicIds } },
      countsTowardMastery: true,
      isCorrect: { not: null },
    },
    orderBy: { recordedAt: 'asc' },
    select: {
      isCorrect: true,
      pointsAwarded: true,
      maxPoints: true,
      item: { select: { topicId: true, type: true } },
      session: { select: { mode: true } },
    },
  });

  const byTopicId = new Map<string, BktObservation[]>();
  for (const row of rows) {
    if (row.isCorrect === null) continue;
    const bucket = byTopicId.get(row.item.topicId) ?? [];
    const isRubricType =
      row.item.type === ItemType.DESCRIPTIVE ||
      row.item.type === ItemType.CRITICAL_THINKING ||
      row.item.type === ItemType.PERFORMANCE;
    bucket.push({
      // Rubric items are partial-credit: derive pass/fail from the score, not the full-marks flag.
      isCorrect:
        isRubricType && row.pointsAwarded !== null && row.maxPoints !== null
          ? isRubricPass(Number(row.pointsAwarded), row.maxPoints)
          : row.isCorrect,
      // Typed/constructed answers can't be picked by chance from a visible list.
      guess: row.item.type === ItemType.MULTIPLE_CHOICE ? BKT_GUESS : BKT_GUESS_SHORT_ANSWER,
      isLearningOpportunity: LEARNING_MODES.has(row.session.mode),
    });
    byTopicId.set(row.item.topicId, bucket);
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

/**
 * @description Each topic's BKT starting point: its domain's pre-assessment score
 * (`diagnosticPrior`), or `BKT_PRIOR_L0` for a student without a `DiagnosticResult`.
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
    select: { domainScores: true },
  });
  if (!result) return priors;

  const scores = readDomainScores(result.domainScores);
  const topics = await tx.topic.findMany({
    where: { id: { in: topicIds } },
    select: { id: true, ...TOPIC_DOMAIN_SELECT },
  });
  for (const topic of topics) {
    const score = scores.get(topic.subsection.section.domain.code);
    if (score) priors.set(topic.id, diagnosticPrior(score.earned, score.possible));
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

// Comfortably longer than any realistic single Study Area session, so a lazy sweep (run on the
// next startSession call, see below) never abandons a session someone is still actively on.
const STALE_SESSION_HOURS = 6;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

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
   * `PracticeSession`, any mode — starting a session isn't enough. Runs one bounded query (recent
   * completions, for the streak/heatmap) plus one unbounded `count()` (lifetime total), then
   * buckets in application code — the same shape as `ContentBankService.listItems` and
   * `AuthService.getMonthlyRegistrationCounts`, well within the pilot's scale target.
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
   * @description Starts a new practice session for `userId`. `topicId` is required for Study Area
   * and forbidden for every other mode; `config` (the Library Practice setup's `PracticeConfig`)
   * is required for TARGETED and forbidden for every other mode. Passing either on the wrong mode
   * is rejected rather than silently stored (the DB's `practice_sessions_topic_id_scoped`/
   * `practice_sessions_config_scoped` CHECK constraints backstop this at the schema level too).
   * Before creating the row, lazily flips any of this user's stale `IN_PROGRESS` sessions to
   * `ABANDONED` — a cheap self-healing sweep (no scheduler/cron) that bounds unbounded growth
   * from sessions the student never explicitly completed (closed tab, browser back, etc.).
   */
  async startSession(
    userId: string,
    mode: SessionMode,
    topicId?: string,
    config?: PracticeConfig,
  ): Promise<PracticeSession> {
    if (mode !== SessionMode.STUDY_AREA && topicId) {
      throw new BadRequestException('topicId is only valid for STUDY_AREA sessions');
    }
    // Study Area routing is topic-scoped — a Study Area session without a topic has nothing to
    // route within.
    if (mode === SessionMode.STUDY_AREA && !topicId) {
      throw new BadRequestException('STUDY_AREA sessions need a topicId');
    }
    if (mode !== SessionMode.TARGETED && config) {
      throw new BadRequestException('config is only valid for TARGETED sessions');
    }
    if (mode === SessionMode.TARGETED && !config) {
      throw new BadRequestException('TARGETED sessions need a config');
    }

    const staleThreshold = new Date(Date.now() - STALE_SESSION_HOURS * 60 * 60 * 1000);
    await this.prisma.practiceSession.updateMany({
      where: {
        userId,
        status: SessionStatus.IN_PROGRESS,
        startedAt: { lt: staleThreshold },
        // An expired Mock Exam is auto-submitted and graded by mock-exam/, never abandoned
        // unscored — it already used the week's attempt.
        mode: { not: SessionMode.MOCK_EXAM },
      },
      data: { status: SessionStatus.ABANDONED },
    });

    return this.prisma.practiceSession.create({
      data: {
        userId,
        mode,
        topicId: topicId ?? null,
        config: config ? (config as unknown as Prisma.InputJsonValue) : undefined,
      },
    });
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
   */
  async completeSession(userId: string, sessionId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const completedAt = new Date();
      const { count } = await tx.practiceSession.updateMany({
        where: { id: sessionId, userId, status: SessionStatus.IN_PROGRESS },
        data: { status: SessionStatus.SUBMITTED, completedAt },
      });
      if (count === 0) {
        throw new NotFoundException('Practice session not found');
      }

      const responses = await tx.itemResponse.findMany({
        where: { sessionId, countsTowardMastery: true, isCorrect: { not: null } },
        select: { item: { select: { topicId: true } } },
      });
      const topicIds = [...new Set(responses.map((response) => response.item.topicId))];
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
   * @description Closes a graded Mock Exam in one transaction: records every answered item as an
   * `ItemResponse` (MCQ/short-answer ones as mastery evidence — no learning transition, since a
   * Mock Exam gives no feedback during the attempt), recomputes each touched topic's estimate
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
      await tx.itemResponse.createMany({
        data: input.responses.map((response, index) => ({
          sessionId: input.sessionId,
          userId: input.userId,
          itemId: response.itemId,
          isCorrect: response.isCorrect,
          countsTowardMastery: response.countsTowardMastery,
          responsePayload: response.responsePayload as Prisma.InputJsonValue,
          pointsAwarded: response.pointsAwarded,
          maxPoints: response.maxPoints,
          gradingDetail: response.gradingDetail as Prisma.InputJsonValue,
          recordedAt: new Date(start + index),
        })),
      });

      const topicIds = [
        ...new Set(
          input.responses
            .filter((response) => response.countsTowardMastery && response.isCorrect !== null)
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
    const [answered, graded, correct] = await Promise.all([
      this.prisma.itemResponse.count({ where: { userId, recordedAt } }),
      this.prisma.itemResponse.count({
        where: { userId, recordedAt, isCorrect: { not: null } },
      }),
      this.prisma.itemResponse.count({
        where: { userId, recordedAt, isCorrect: true },
      }),
    ]);
    return { answered, graded, correct };
  }

  /** When this student last completed a session (any mode, the diagnostic included), or `null`. */
  async getLastCompletedSessionAt(userId: string): Promise<Date | null> {
    const session = await this.prisma.practiceSession.findFirst({
      where: { userId, status: SessionStatus.SUBMITTED, completedAt: { not: null } },
      orderBy: { completedAt: 'desc' },
      select: { completedAt: true },
    });
    return session?.completedAt ?? null;
  }

  /**
   * @description When each response since `since` was stored ungraded (an AI rubric or Judge0 step
   * failed, so no score was guessed) — platform-wide and aggregate-only, for the admin's grading
   * failure notification. Capped, since only the per-day count is shown.
   */
  async listUngradedResponseTimesSince(since: Date): Promise<Date[]> {
    const rows = await this.prisma.itemResponse.findMany({
      where: {
        recordedAt: { gte: since },
        gradingDetail: { path: ['status'], equals: 'ungraded' },
      },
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

  /** Every mastery snapshot this student has, oldest first — the Study Profile Radar's history. */
  async getMasterySnapshots(userId: string): Promise<StoredMasterySnapshot[]> {
    return this.prisma.masterySnapshot.findMany({
      where: { userId },
      orderBy: { recordedAt: 'asc' },
      select: { topicId: true, estimate: true, isBaseline: true, recordedAt: true },
    });
  }

  /**
   * @description The student's most recently completed Study Area, Zen, and Mock Exam sessions,
   * newest first, each with its answer counts — the Practice page's Recent Sessions list.
   */
  async getRecentSessions(userId: string, limit: number): Promise<RecentSessionInfo[]> {
    const sessions = await this.prisma.practiceSession.findMany({
      where: {
        userId,
        status: SessionStatus.SUBMITTED,
        mode: {
          in: [
            SessionMode.STUDY_AREA,
            SessionMode.ZEN,
            SessionMode.MOCK_EXAM,
            SessionMode.TARGETED,
          ],
        },
      },
      orderBy: { completedAt: 'desc' },
      take: limit,
      select: {
        id: true,
        mode: true,
        completedAt: true,
        startedAt: true,
        topic: { select: { name: true } },
        mockExamReport: { select: { projectedScore: true, answeredCount: true } },
      },
    });
    if (sessions.length === 0) return [];

    const counts = await this.prisma.itemResponse.groupBy({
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

    return sessions.map((session) => ({
      id: session.id,
      mode: session.mode,
      completedAt: session.completedAt ?? session.startedAt,
      topicName: session.topic?.name ?? null,
      projectedScore: session.mockExamReport?.projectedScore ?? null,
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
   * @description Which of `topicIds` this student has a finished real Study Area session for
   * today (`STUDY_DAY_TIME_ZONE`) — the Study Plan Day panel's "Completed" badge. Only
   * `STUDY_AREA` sessions carry a scoped `topicId` (Zen/Targeted don't — see `PracticeSession`'s
   * schema comment), so that's the only mode this can check against.
   */
  async getTopicsCompletedToday(
    userId: string,
    topicIds: string[],
    now: Date,
  ): Promise<Set<string>> {
    if (topicIds.length === 0) return new Set();
    const sessions = await this.prisma.practiceSession.findMany({
      where: {
        userId,
        mode: SessionMode.STUDY_AREA,
        status: SessionStatus.SUBMITTED,
        topicId: { in: topicIds },
        completedAt: { gte: startOfStudyDay(now) },
      },
      select: { topicId: true },
    });
    return new Set(sessions.map((session) => session.topicId).filter((id): id is string => !!id));
  }

  /** Distinct items this student has answered per topic, any mode — the Study Plan's
   *  "questions completed". Distinct by item, so re-answering an item doesn't inflate it. */
  async getAnsweredItemCountsByTopic(userId: string): Promise<Map<string, number>> {
    const answered = await this.prisma.itemResponse.findMany({
      where: { userId },
      distinct: ['itemId'],
      select: { item: { select: { topicId: true } } },
    });
    const counts = new Map<string, number>();
    for (const { item } of answered) {
      counts.set(item.topicId, (counts.get(item.topicId) ?? 0) + 1);
    }
    return counts;
  }

  /** This student's most recent `isCorrect` per item, any mode — the Library's "last result" dot
   *  (Standards §6.16). `orderBy` + `distinct` together keep only the latest row per item. */
  async getLatestResultByItem(userId: string): Promise<Map<string, boolean | null>> {
    const latest = await this.prisma.itemResponse.findMany({
      where: { userId },
      orderBy: { recordedAt: 'desc' },
      distinct: ['itemId'],
      select: { itemId: true, isCorrect: true },
    });
    return new Map(latest.map((response) => [response.itemId, response.isCorrect]));
  }

  /**
   * @description Guards a Study Area/Zen answer before it's graded — run first so an invalid
   * submission never spends an AI or Judge0 call. The session must be this student's, in progress,
   * and a practice mode (Diagnostic has its own batch endpoint; Mock Exam withholds feedback and
   * is out of this flow — design rule #5). A Study Area session only accepts items from its own
   * topic.
   */
  async assertPracticeSessionOpen(
    userId: string,
    sessionId: string,
    itemTopicId: string,
  ): Promise<void> {
    const session = await this.loadOpenPracticeSession(userId, sessionId);
    if (session.mode === SessionMode.STUDY_AREA && session.topicId !== itemTopicId) {
      throw new BadRequestException("Item is not part of this Study Area session's topic");
    }
  }

  /** The session's identity for the practice header — title source, ordinal, and status — plus
   *  the items already answered in it, so a reloaded page can restore its progress. */
  async getPracticeSessionSummary(userId: string, sessionId: string): Promise<PracticeSessionInfo> {
    const session = await this.prisma.practiceSession.findUnique({
      where: { id: sessionId },
      include: { topic: { select: { name: true } } },
    });
    if (!session || session.userId !== userId) {
      throw new NotFoundException('Practice session not found');
    }
    const [sessionNumber, answered] = await Promise.all([
      this.prisma.practiceSession.count({
        where: { userId, mode: session.mode, startedAt: { lte: session.startedAt } },
      }),
      this.prisma.itemResponse.findMany({
        where: { sessionId },
        orderBy: { recordedAt: 'asc' },
        select: { itemId: true },
      }),
    ]);
    return {
      id: session.id,
      mode: session.mode,
      status: session.status,
      topicId: session.topicId,
      topicName: session.topic?.name ?? null,
      sessionNumber,
      answeredItemIds: answered.map((row) => row.itemId),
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

    // The Results page's "domain" is `Domain` (M1–M4, renamed from `Area`, same as the
    // Library's) — same level `TOPIC_DOMAIN_SELECT` resolves now that `CompetencyDomain`
    // is gone, but this needs `name` too, which that constant doesn't select.
    const itemSelect = {
      type: true,
      question: true,
      explanation: true,
      contentData: true,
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

    const rows = await this.prisma.itemResponse.findMany({
      where: { sessionId },
      orderBy: { recordedAt: 'asc' },
      select: {
        itemId: true,
        isCorrect: true,
        pointsAwarded: true,
        maxPoints: true,
        responsePayload: true,
        gradingDetail: true,
        item: { select: itemSelect },
      },
    });

    type ItemRow = (typeof rows)[number]['item'];
    const itemFields = (itemId: string, item: ItemRow) => ({
      itemId,
      type: item.type,
      question: item.question,
      explanation: item.explanation,
      contentData: item.contentData,
      domainCode: item.topic.subsection.section.domain.code,
      domainName: item.topic.subsection.section.domain.name,
      topicId: item.topic.id,
      topicName: item.topic.name,
    });

    const answered: SessionResponseDetail[] = rows.map((row) => ({
      ...itemFields(row.itemId, row.item),
      answered: true,
      isCorrect: row.isCorrect,
      pointsAwarded: row.pointsAwarded === null ? null : Number(row.pointsAwarded),
      maxPoints: row.maxPoints,
      responsePayload: row.responsePayload,
      gradingDetail: row.gradingDetail,
    }));

    const answeredById = new Map(answered.map((detail) => [detail.itemId, detail]));
    const servedIds = [...new Set(session.servedItemIds)];
    const skippedIds = servedIds.filter((itemId) => !answeredById.has(itemId));
    const skippedItems = skippedIds.length
      ? await this.prisma.practiceItem.findMany({
          where: { id: { in: skippedIds } },
          select: { id: true, ...itemSelect },
        })
      : [];
    const skippedById = new Map(skippedItems.map((item) => [item.id, item]));

    const ordered: SessionResponseDetail[] = servedIds.flatMap((itemId) => {
      const detail = answeredById.get(itemId);
      if (detail) return [detail];
      const item = skippedById.get(itemId);
      if (!item) return [];
      return [
        {
          ...itemFields(itemId, item),
          answered: false,
          isCorrect: null,
          pointsAwarded: null,
          maxPoints: null,
          responsePayload: null,
          gradingDetail: null,
        },
      ];
    });
    const servedSet = new Set(servedIds);
    return [...ordered, ...answered.filter((detail) => !servedSet.has(detail.itemId))];
  }

  /**
   * @description Appends items `next-items` just handed out to the session's `servedItemIds`
   * (skipping any already there), so Results can list questions given but never answered.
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

    const [ownSnapshots, areas] = await Promise.all([
      this.prisma.masterySnapshot.findMany({
        where: { userId, sessionId },
        select: { topicId: true, estimate: true },
      }),
      this.prisma.domain.findMany({
        orderBy: { code: 'asc' },
        select: {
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

    const touchedAreaCodes = new Set<string>();
    const results: SessionDomainDeltaRow[] = [];
    for (const area of areas) {
      const topicIds = area.sections.flatMap((section) =>
        section.subsections.flatMap((subsection) => subsection.topics.map((topic) => topic.id)),
      );
      const touched = topicIds.filter((topicId) => toByTopicId.has(topicId));
      if (touched.length === 0) continue;
      touchedAreaCodes.add(area.code);
      results.push({
        code: area.code,
        name: area.name,
        from: average(touched.map((topicId) => fromByTopicId.get(topicId) ?? 0)) * 100,
        to: average(touched.map((topicId) => toByTopicId.get(topicId) ?? 0)) * 100,
        inSession: true,
      });
    }

    const untouchedAreas = areas.filter((area) => !touchedAreaCodes.has(area.code));
    if (untouchedAreas.length > 0) {
      const untouchedTopicIds = untouchedAreas.flatMap((area) =>
        area.sections.flatMap((section) =>
          section.subsections.flatMap((subsection) => subsection.topics.map((topic) => topic.id)),
        ),
      );
      const estimates = await this.prisma.masteryEstimate.findMany({
        where: { userId, topicId: { in: untouchedTopicIds } },
        select: { topicId: true, estimate: true },
      });
      const estimateByTopicId = new Map(estimates.map((row) => [row.topicId, row.estimate]));
      for (const area of untouchedAreas) {
        const topicIds = area.sections.flatMap((section) =>
          section.subsections.flatMap((subsection) => subsection.topics.map((topic) => topic.id)),
        );
        const known = topicIds.filter((topicId) => estimateByTopicId.has(topicId));
        const pct =
          known.length > 0
            ? average(known.map((topicId) => estimateByTopicId.get(topicId)!)) * 100
            : 0;
        results.push({ code: area.code, name: area.name, from: pct, to: pct, inSession: false });
      }
    }

    return results;
  }

  /**
   * @description Routes the next `count` items for an open Study Area/Zen session
   * (`pickNextItems` — two-tier for Zen, topic-scoped for Study Area). Stateless across calls:
   * the session's own answered items plus the client's served-but-unanswered ids
   * (`servedItemIds`) are excluded and count toward type rotation, so reloading or fetching ahead
   * never repeats an item within the session.
   */
  async routeNextItemIds(input: RouteNextItemsInput): Promise<RoutedItemIds> {
    const session = await this.loadOpenPracticeSession(input.userId, input.sessionId);
    if (session.mode === SessionMode.TARGETED) {
      return this.routeTargetedItemIds(session, input);
    }

    const topicScope = session.mode === SessionMode.STUDY_AREA ? session.topicId : null;

    const [items, answeredInSession, lastAnswered, estimates] = await Promise.all([
      this.prisma.practiceItem.findMany({
        // CRITICAL_THINKING is excluded — like Mock Exam's paper slots, Zen/Study Area's type
        // rotation (`ROUTING_ITEM_TYPES`) is defined over the four official TOPCIT types only;
        // it has no adaptive-routing slot yet (TARGETED mode can still serve it explicitly, by
        // request — see `routeTargetedItemIds`/`itemTypeFor`).
        where: {
          ...(topicScope ? { topicId: topicScope } : {}),
          type: { not: ItemType.CRITICAL_THINKING },
        },
        select: {
          id: true,
          topicId: true,
          type: true,
          difficulty: true,
          topic: { select: TOPIC_DOMAIN_SELECT },
        },
      }),
      this.prisma.itemResponse.findMany({
        where: { sessionId: input.sessionId },
        select: { itemId: true },
      }),
      this.prisma.itemResponse.groupBy({
        by: ['itemId'],
        where: { userId: input.userId },
        _max: { recordedAt: true },
      }),
      this.getMasteryEstimates(input.userId),
    ]);

    const candidates: RoutingCandidate[] = items.map((item) => ({
      id: item.id,
      topicId: item.topicId,
      domainCode: item.topic.subsection.section.domain.code,
      // Safe: the query above already excludes CRITICAL_THINKING.
      type: toRoutingItemType(item.type as Exclude<ItemType, 'CRITICAL_THINKING'>),
      difficulty: item.difficulty,
    }));
    const typeById = new Map(candidates.map((candidate) => [candidate.id, candidate.type]));

    const excludedItemIds = new Set([
      ...answeredInSession.map((row) => row.itemId),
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
            row._max.recordedAt ? [[row.itemId, row._max.recordedAt] as const] : [],
          ),
        ),
        now: new Date(),
        random: input.random ?? Math.random,
      },
      topicScope ? 'topic' : 'zen',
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
    const config = session.config as unknown as PracticeConfig;

    const [answeredInSession, items] = await Promise.all([
      this.prisma.itemResponse.findMany({
        where: { sessionId: input.sessionId },
        select: { itemId: true },
      }),
      this.prisma.practiceItem.findMany({
        where: {
          topicId: { in: config.subtopicIds },
          ...(config.types.length > 0 ? { type: { in: config.types.map(itemTypeFor) } } : {}),
        },
        select: { id: true },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    const excludedItemIds = new Set([
      ...answeredInSession.map((row) => row.itemId),
      ...input.servedItemIds,
    ]);
    const remainingTowardConfig = Math.max(0, config.count - excludedItemIds.size);
    const available = items.filter((item) => !excludedItemIds.has(item.id));
    const take = Math.min(input.count, remainingTowardConfig, available.length);

    return {
      itemIds: available.slice(0, take).map((item) => item.id),
      exhausted: take < input.count,
    };
  }

  /** Owner + in-progress + practice-mode check shared by every Study Area/Zen/Targeted
   *  operation. TARGETED (the Library's Practice setup) reuses this same routing/response
   *  pipeline rather than a forked one — see `routeNextItemIds`'s TARGETED branch. */
  private async loadOpenPracticeSession(
    userId: string,
    sessionId: string,
  ): Promise<PracticeSession> {
    const session = await this.prisma.practiceSession.findUnique({ where: { id: sessionId } });
    if (!session || session.userId !== userId) {
      throw new NotFoundException('Practice session not found');
    }
    if (
      session.mode !== SessionMode.STUDY_AREA &&
      session.mode !== SessionMode.ZEN &&
      session.mode !== SessionMode.TARGETED
    ) {
      throw new BadRequestException(
        'Only Study Area, Zen Mode and Targeted sessions accept practice answers',
      );
    }
    if (session.status !== SessionStatus.IN_PROGRESS) {
      throw new BadRequestException('Session is not in progress');
    }
    return session;
  }

  /**
   * @description Records one server-graded Study Area/Zen response, then — if it counts toward
   * mastery and was gradable — recomputes that topic's estimate from its full history with the
   * BKT learning transition applied after each practice response. The session is re-checked
   * inside the transaction, so a response can't land on a session completed mid-grading.
   *
   * A per-(student, topic) advisory lock serializes concurrent recomputes: without it, two
   * answers on the same topic committing together could each fold a history missing the other's
   * row, leaving a stale estimate as the last write.
   *
   * @returns The topic's updated estimate, or `null` when this response doesn't move mastery.
   */
  async recordPracticeResponse(input: PracticeResponseInput): Promise<TopicMasteryResult | null> {
    return this.prisma.$transaction(async (tx) => {
      const session = await tx.practiceSession.findFirst({
        where: { id: input.sessionId, userId: input.userId, status: SessionStatus.IN_PROGRESS },
        select: { id: true },
      });
      if (!session) {
        throw new BadRequestException('Session is not in progress');
      }

      // One answer per item per session — a double-submit or an answer after a reveal-as-miss
      // must not record twice (or let a peeked answer count as correct). Serialized per
      // (session, item) so two concurrent submits can't both pass the check.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`response:${input.sessionId}:${input.itemId}`}))`;
      const existing = await tx.itemResponse.findFirst({
        where: { sessionId: input.sessionId, itemId: input.itemId },
        select: { id: true },
      });
      if (existing) {
        throw new ConflictException('This item was already answered in this session');
      }

      const movesMastery = input.countsTowardMastery && input.isCorrect !== null;
      if (movesMastery) {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`mastery:${input.userId}:${input.topicId}`}))`;
      }

      await tx.itemResponse.create({
        data: {
          sessionId: input.sessionId,
          userId: input.userId,
          itemId: input.itemId,
          isCorrect: input.isCorrect,
          countsTowardMastery: input.countsTowardMastery,
          responsePayload: input.responsePayload as Prisma.InputJsonValue,
          pointsAwarded: input.pointsAwarded,
          maxPoints: input.maxPoints,
          gradingDetail: input.gradingDetail as Prisma.InputJsonValue,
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
        topicCode: topic.code,
        topicName: topic.name,
        domainCode: topic.subsection.section.domain.code,
        estimate,
        observationCount,
      };
    });
  }

  /**
   * @description The Initial Knowledge Graph Calculation: records a Diagnostic Placement
   * Assessment's answers as `ItemResponse` rows, then computes and persists the per-topic
   * `MasteryEstimate` baseline (plus an `isBaseline` `MasterySnapshot`) that seeds the Knowledge
   * Map and Study Roadmap, per SRS UC-2.1. Submitting the diagnostic *is* completing it — there's
   * no separate `completeSession` call for this mode.
   *
   * `isCorrect` is client-supplied for now, same interim trust boundary already accepted for
   * `runCode`/`explainItem` (`docs/TO-RESOLVE.md`) — `PracticeItem.payload` has no typed schema
   * yet to grade an MCQ answer against server-side. `clientResponseId`/`answeredAt`/`timeSpentMs`
   * (documented on `ItemResponse` in DATA-MODEL.md) are omitted for the same reason: no real
   * client exists yet to source them from — see `docs/TO-RESOLVE.md`.
   *
   * Each topic's estimate is recomputed from that topic's *entire* `ItemResponse` history, not
   * just this batch — matches D5 ("Progress Sync always recomputes mastery from the server-side
   * response log as canonical, never trusting a client-calculated number"), including any Study
   * Area/Zen responses already on record (`computeMasteryEstimate`).
   */
  async recordDiagnosticResponses(
    userId: string,
    sessionId: string,
    responses: DiagnosticResponseInput[],
  ): Promise<TopicMasteryResult[]> {
    if (responses.length === 0) {
      throw new BadRequestException('responses must not be empty');
    }

    const session = await this.prisma.practiceSession.findUnique({ where: { id: sessionId } });
    if (!session || session.userId !== userId) {
      throw new NotFoundException('Practice session not found');
    }
    if (session.mode !== SessionMode.DIAGNOSTIC) {
      throw new BadRequestException('Session is not a diagnostic assessment');
    }
    if (session.status !== SessionStatus.IN_PROGRESS) {
      throw new BadRequestException('Session is not in progress');
    }

    const itemIds = [...new Set(responses.map((response) => response.itemId))];
    const items = await this.prisma.practiceItem.findMany({
      where: { id: { in: itemIds } },
      select: { id: true, topicId: true },
    });
    const topicIdByItemId = new Map(items.map((item) => [item.id, item.topicId]));
    if (topicIdByItemId.size !== itemIds.length) {
      throw new BadRequestException('One or more itemIds do not exist');
    }

    const touchedTopicIds = [...new Set(itemIds.map((itemId) => topicIdByItemId.get(itemId)!))];

    return this.prisma.$transaction(async (tx) => {
      const now = Date.now();
      // Stamped `now + index` ms apart: a batch insert would otherwise land every row at the same
      // instant, and the later per-topic fold needs a stable `recordedAt` order to reconstruct the
      // sequence the student actually answered in.
      await tx.itemResponse.createMany({
        data: responses.map((response, index) => ({
          sessionId,
          userId,
          itemId: response.itemId,
          isCorrect: response.isCorrect,
          // Every diagnostic item is MCQ, which does count toward the mastery model — unlike the
          // coding/diagram responses this column exists to exclude (see the schema doc comment).
          countsTowardMastery: true,
          recordedAt: new Date(now + index),
        })),
      });

      const { count } = await tx.practiceSession.updateMany({
        where: { id: sessionId, userId, status: SessionStatus.IN_PROGRESS },
        data: { status: SessionStatus.SUBMITTED, completedAt: new Date(now) },
      });
      if (count === 0) {
        // Lost a race against a concurrent submit/complete of the same session.
        throw new BadRequestException('Session is not in progress');
      }

      const observationsByTopicId = await loadTopicObservations(tx, userId, touchedTopicIds);

      const topics = await tx.topic.findMany({
        where: { id: { in: touchedTopicIds } },
        include: TOPIC_DOMAIN_INCLUDE,
      });

      const results: TopicMasteryResult[] = [];
      for (const topic of topics) {
        const observations = observationsByTopicId.get(topic.id) ?? [];
        const estimate = computeMasteryEstimate(observations);
        const observationCount = observations.length;
        const computedAt = new Date(now);

        await tx.masteryEstimate.upsert({
          where: { userId_topicId: { userId, topicId: topic.id } },
          create: {
            userId,
            topicId: topic.id,
            estimate,
            observationCount,
            lastComputedAt: computedAt,
          },
          update: { estimate, observationCount, lastComputedAt: computedAt },
        });
        await tx.masterySnapshot.create({
          data: {
            userId,
            sessionId,
            topicId: topic.id,
            estimate,
            isBaseline: true,
            recordedAt: computedAt,
          },
        });

        results.push({
          topicId: topic.id,
          topicCode: topic.code,
          topicName: topic.name,
          domainCode: topic.subsection.section.domain.code,
          estimate,
          observationCount,
        });
      }

      return results;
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
        const topics = await tx.topic.findMany({ select: { id: true, ...TOPIC_DOMAIN_SELECT } });
        const seeded = topics.flatMap((topic) => {
          const prior = priorByDomain.get(topic.subsection.section.domain.code as TopcitModuleCode);
          return prior === undefined ? [] : [{ topicId: topic.id, prior }];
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
      });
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
