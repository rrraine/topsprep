import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { SessionMode, SessionStatus, type PracticeSession } from '@topsprep/db';
import { PrismaService } from '../prisma/index.js';
import { computeInitialMasteryEstimate } from './bkt.util.js';
import { studyDayKeysBackFrom, toStudyDayKey } from './study-day.util.js';

interface ModuleStatus {
  module: string;
  ready: boolean;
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
   * @description Starts a new practice session for `userId`. `topicId` is Study Area-only —
   * every other mode leaves it `undefined`/`null`; passing one for any other mode is rejected
   * rather than silently stored (the DB's `practice_sessions_topic_id_scoped` CHECK constraint
   * backstops this at the schema level too). Before creating the row, lazily flips any of this
   * user's stale `IN_PROGRESS` sessions to `ABANDONED` — a cheap self-healing sweep (no
   * scheduler/cron) that bounds unbounded growth from sessions the student never explicitly
   * completed (closed tab, browser back, etc.).
   */
  async startSession(
    userId: string,
    mode: SessionMode,
    topicId?: string,
  ): Promise<PracticeSession> {
    if (mode !== SessionMode.STUDY_AREA && topicId) {
      throw new BadRequestException('topicId is only valid for STUDY_AREA sessions');
    }

    const staleThreshold = new Date(Date.now() - STALE_SESSION_HOURS * 60 * 60 * 1000);
    await this.prisma.practiceSession.updateMany({
      where: { userId, status: SessionStatus.IN_PROGRESS, startedAt: { lt: staleThreshold } },
      data: { status: SessionStatus.ABANDONED },
    });

    return this.prisma.practiceSession.create({
      data: { userId, mode, topicId: topicId ?? null },
    });
  }

  /**
   * @description Marks a practice session completed, scoped to its owner so one student can
   * never complete another's session, and to `IN_PROGRESS` so a duplicate/retried complete call
   * (e.g. a race between two exit paths) can't silently re-arm an already-`SUBMITTED` session and
   * shift which calendar day it counts toward. Throws `NotFoundException` (never a raw Prisma
   * error) if no matching in-progress session exists for this user — callers already treat
   * completion as best-effort, so this is a safe no-op from their perspective.
   */
  async completeSession(userId: string, sessionId: string): Promise<void> {
    const { count } = await this.prisma.practiceSession.updateMany({
      where: { id: sessionId, userId, status: SessionStatus.IN_PROGRESS },
      data: { status: SessionStatus.SUBMITTED, completedAt: new Date() },
    });

    if (count === 0) {
      throw new NotFoundException('Practice session not found');
    }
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
   * response log as canonical, never trusting a client-calculated number"). Costs nothing extra
   * today since the diagnostic is the only response source that exists yet.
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

      // No topicId column on ItemResponse (matches the documented schema) — resolve each
      // response's topic via its item, scoped to the touched topics through PracticeItem's own
      // topicId rather than filtering ItemResponse directly.
      const allResponses = await tx.itemResponse.findMany({
        where: { userId, item: { topicId: { in: touchedTopicIds } }, countsTowardMastery: true },
        orderBy: { recordedAt: 'asc' },
        select: { isCorrect: true, item: { select: { topicId: true } } },
      });

      const responsesByTopicId = new Map<string, boolean[]>();
      for (const response of allResponses) {
        if (response.isCorrect === null) continue; // ungraded (e.g. a future diagram response)
        const bucket = responsesByTopicId.get(response.item.topicId) ?? [];
        bucket.push(response.isCorrect);
        responsesByTopicId.set(response.item.topicId, bucket);
      }

      const topics = await tx.topic.findMany({
        where: { id: { in: touchedTopicIds } },
        include: {
          subsection: {
            include: { section: { include: { area: { include: { domain: true } } } } },
          },
        },
      });

      const results: TopicMasteryResult[] = [];
      for (const topic of topics) {
        const orderedIsCorrect = responsesByTopicId.get(topic.id) ?? [];
        const estimate = computeInitialMasteryEstimate(orderedIsCorrect);
        const observationCount = orderedIsCorrect.length;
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
          domainCode: topic.subsection.section.area.domain.code,
          estimate,
          observationCount,
        });
      }

      return results;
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
