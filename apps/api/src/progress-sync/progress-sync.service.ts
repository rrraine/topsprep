import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  QuestionType,
  SessionMode,
  SessionStatus,
  type PracticeSession,
  type Prisma,
} from '@topsprep/db';
import type { ContentBankItemType, PracticeConfig } from '@topsprep/types';
import { PrismaService } from '../prisma/index.js';
import {
  BKT_GUESS,
  BKT_GUESS_SHORT_ANSWER,
  isRubricPass,
  computeMasteryEstimate,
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
  /** 1-based ordinal of this session among the student's sessions of the same mode. */
  sessionNumber: number;
  /** Items already answered in this session, in answer order. */
  answeredItemIds: string[];
}

/** One answered item's raw data for the Results page — see `getSessionResponseDetails`. */
export interface SessionResponseDetail {
  questionId: string;
  isCorrect: boolean | null;
  pointsAwarded: number | null;
  maxPoints: number | null;
  responsePayload: Prisma.JsonValue;
  type: QuestionType;
  criticalThinkingScore: number | null;
  question: string;
  aiExplanationText: string;
  mcqOption: { options: Prisma.JsonValue; correctAnswer: string } | null;
  modelAnswer: { modelText: Prisma.JsonValue } | null;
  /** Domain code, e.g. `M1`. */
  domainCode: string;
  /** Domain name, e.g. `Software Development`. */
  domainName: string;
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
  /** `targetMasteryFor(goalLevel)` — routing weights topics by their gap to it. */
  targetMastery: number;
  /** Injected for deterministic tests; defaults to `Math.random`. */
  random?: () => number;
}

export interface RoutedItemIds {
  itemIds: string[];
  /** Fewer than `count` items were left — every item in scope has been served this session. */
  exhausted: boolean;
}

/** `Domain.code` was removed from the schema — every TOPCIT subject code is `M${Domain.id}`
 *  (1→M1 … 4→M4), relying on the seed script's fixed M1-M4 insertion order. */
function domainCodeFor(domainId: number): string {
  return `M${domainId}`;
}

// `Domain` is only recorded once, on `Section` — reaching it from a Topic walks the whole chain.
// Zen Mode's two-tier routing (`item-routing.util.ts`) runs its domain tier over these 4 rows
// directly.
const TOPIC_DOMAIN_INCLUDE = {
  subsection: { include: { section: { include: { domain: true } } } },
} as const satisfies Prisma.TopicInclude;

// Same chain as a `select`, for queries that only need the Domain id.
const TOPIC_DOMAIN_SELECT = {
  subsection: { select: { section: { select: { domain: { select: { id: true } } } } } },
} as const satisfies Prisma.TopicSelect;

// Modes whose responses are followed by immediate feedback — the BKT learning transition applies
// after them. Mock Exam (no feedback during the attempt) doesn't qualify. TARGETED (Library
// Practice setup) does, regardless of its own check:'each'/'end' choice — it's deliberate
// practice on chosen topics either way, not a withheld-feedback exam.
const LEARNING_MODES: ReadonlySet<SessionMode> = new Set([SessionMode.ZEN, SessionMode.TARGETED]);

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
): Promise<Map<string, BktObservation[]>> {
  const rows = await tx.questionResponse.findMany({
    where: {
      userId,
      question: { topicId: { in: topicIds } },
      isCorrect: { not: null },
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

    return this.prisma.practiceSession.create({
      data: {
        userId,
        mode,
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
      for (const topicId of topicIds) {
        const observations = observationsByTopicId.get(topicId) ?? [];
        const estimate = computeMasteryEstimate(observations);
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
      this.prisma.questionResponse.count({ where: { userId, recordedAt } }),
      this.prisma.questionResponse.count({
        where: { userId, recordedAt, isCorrect: { not: null } },
      }),
      this.prisma.questionResponse.count({
        where: { userId, recordedAt, isCorrect: true },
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
        mockExamReport: { select: { projectedScore: true, answeredCount: true } },
      },
    });
    if (sessions.length === 0) return [];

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

    return sessions.map((session) => ({
      id: session.id,
      mode: session.mode,
      completedAt: session.completedAt ?? session.startedAt,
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
      },
      select: { question: { select: { topicId: true } } },
    });
    return new Set(responses.map((response) => response.question.topicId));
  }

  /** Distinct items this student has answered per topic, any mode — the Study Plan's
   *  "questions completed". Distinct by item, so re-answering an item doesn't inflate it. */
  async getAnsweredItemCountsByTopic(userId: string): Promise<Map<string, number>> {
    const answered = await this.prisma.questionResponse.findMany({
      where: { userId },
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

  /**
   * @description Guards a Zen/Targeted answer before it's graded — run first so an invalid
   * submission never spends an AI call. The session must be this student's, in progress, and a
   * practice mode (Mock Exam withholds feedback and is out of this flow — design rule #5).
   */
  async assertPracticeSessionOpen(userId: string, sessionId: string): Promise<void> {
    await this.loadOpenPracticeSession(userId, sessionId);
  }

  /** The session's identity for the practice header — title source, ordinal, and status — plus
   *  the items already answered in it, so a reloaded page can restore its progress. */
  async getPracticeSessionSummary(userId: string, sessionId: string): Promise<PracticeSessionInfo> {
    const session = await this.prisma.practiceSession.findUnique({ where: { id: sessionId } });
    if (!session || session.userId !== userId) {
      throw new NotFoundException('Practice session not found');
    }
    const [sessionNumber, answered] = await Promise.all([
      this.prisma.practiceSession.count({
        where: { userId, mode: session.mode, startedAt: { lte: session.startedAt } },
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
      answeredItemIds: answered.map((row) => row.questionId),
    };
  }

  /** Every answered/revealed item in a session, in answer order, with everything
   *  `student/session-result.util.ts` needs to build the Results Questions card — content-bank
   *  specific parsing (answer keys, readable rendering) happens there, this is just the raw
   *  rows. Owner-checked the same way `getPracticeSessionSummary` is. */
  async getSessionResponseDetails(
    userId: string,
    sessionId: string,
  ): Promise<SessionResponseDetail[]> {
    const session = await this.prisma.practiceSession.findUnique({ where: { id: sessionId } });
    if (!session || session.userId !== userId) {
      throw new NotFoundException('Practice session not found');
    }

    const rows = await this.prisma.questionResponse.findMany({
      where: { sessionId },
      orderBy: { recordedAt: 'asc' },
      select: {
        questionId: true,
        isCorrect: true,
        pointsAwarded: true,
        maxPoints: true,
        responsePayload: true,
        question: {
          select: {
            type: true,
            criticalThinkingScore: true,
            questionText: true,
            aiExplanationText: true,
            mcqOption: { select: { options: true, correctAnswer: true } },
            modelAnswer: { select: { modelText: true } },
            topic: {
              select: {
                subsection: {
                  select: {
                    section: { select: { domain: { select: { id: true, name: true } } } },
                  },
                },
              },
            },
          },
        },
      },
    });

    return rows.map((row) => ({
      questionId: row.questionId,
      isCorrect: row.isCorrect,
      pointsAwarded: row.pointsAwarded === null ? null : Number(row.pointsAwarded),
      maxPoints: row.maxPoints,
      responsePayload: row.responsePayload,
      type: row.question.type,
      criticalThinkingScore: row.question.criticalThinkingScore,
      question: row.question.questionText,
      aiExplanationText: row.question.aiExplanationText,
      mcqOption: row.question.mcqOption,
      modelAnswer: row.question.modelAnswer,
      domainCode: domainCodeFor(row.question.topic.subsection.section.domain.id),
      domainName: row.question.topic.subsection.section.domain.name,
    }));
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
        code: domainCodeFor(domain.id),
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
          code: domainCodeFor(domain.id),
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
        // CRITICAL_THINKING is excluded — like Mock Exam's paper slots, Zen's type rotation
        // (`ROUTING_ITEM_TYPES`) is defined over the three remaining TOPCIT types only; it has no
        // adaptive-routing slot yet (TARGETED mode can still serve it explicitly, by request —
        // see `routeTargetedItemIds`/`itemTypeFor`).
        where: { type: { not: QuestionType.CRITICAL_THINKING } },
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
      domainCode: domainCodeFor(item.topic.subsection.section.domain.id),
      // Safe: the query above already excludes CRITICAL_THINKING.
      type: toRoutingItemType(item.type as Exclude<QuestionType, 'CRITICAL_THINKING'>),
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
    const config = session.config as unknown as PracticeConfig;

    const [answeredInSession, items] = await Promise.all([
      this.prisma.questionResponse.findMany({
        where: { sessionId: input.sessionId },
        select: { questionId: true },
      }),
      this.prisma.question.findMany({
        where: {
          topicId: { in: config.subtopicIds },
          ...(config.types.length > 0 ? { type: { in: config.types.map(itemTypeFor) } } : {}),
        },
        select: { id: true },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    const excludedItemIds = new Set([
      ...answeredInSession.map((row) => row.questionId),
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
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`response:${input.sessionId}:${input.questionId}`}))`;
      const existing = await tx.questionResponse.findFirst({
        where: { sessionId: input.sessionId, questionId: input.questionId },
        select: { id: true },
      });
      if (existing) {
        throw new ConflictException('This item was already answered in this session');
      }

      const movesMastery = input.isCorrect !== null;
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
      const estimate = computeMasteryEstimate(observations);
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
        domainCode: domainCodeFor(topic.subsection.section.domain.id),
        estimate,
        observationCount,
      };
    });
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
