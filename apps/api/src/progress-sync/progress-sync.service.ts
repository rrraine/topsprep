import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { SessionMode, SessionStatus, type PracticeSession } from '@topsprep/db';
import { PrismaService } from '../prisma/index.js';
import { studyDayKeysBackFrom, toStudyDayKey } from './study-day.util.js';

interface ModuleStatus {
  module: string;
  ready: boolean;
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
