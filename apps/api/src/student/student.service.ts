import { BadRequestException, Injectable } from '@nestjs/common';
import type { SessionMode } from '@topsprep/db';
import type {
  CodeExecutionRequest,
  CodeExecutionResult,
  DiagnosticBaselineResult,
  ExplanationRequest,
  ExplanationResult,
  MockExamRunResult,
  RunCodeContext,
  StudentDashboardOverview,
  StudentProfileOverview,
} from '@topsprep/types';
import { topcitGoalLevelLabel } from '@topsprep/types';
import { AiGatewayService } from '../ai-gateway/index.js';
import { AuthService } from '../auth/index.js';
import { ExecutionService } from '../execution/index.js';
import {
  ProgressSyncService,
  toStudyDayKey,
  type DiagnosticResponseInput,
  type StudyActivitySummary,
  type TopicMasteryResult,
} from '../progress-sync/index.js';
import { daysUntilExamFrom, toExamCountdown } from './exam-countdown.util.js';

const MAX_EXAM_DATE_YEARS_AHEAD = 5;

interface StudentModuleStatus {
  module: string;
  ready: boolean;
  authModuleReachable: boolean;
}

interface StartedSession {
  id: string;
  startedAt: Date;
}

@Injectable()
export class StudentService {
  constructor(
    private readonly authService: AuthService,
    private readonly executionService: ExecutionService,
    private readonly progressSyncService: ProgressSyncService,
    private readonly aiGatewayService: AiGatewayService,
  ) {}

  getModuleStatus(): StudentModuleStatus {
    return {
      module: 'student',
      ready: true,
      authModuleReachable: this.authService.getModuleStatus().ready,
    };
  }

  /**
   * @description Runs a coding submission through the Execution Service (Judge0). Thin
   * pass-through for now — a later ticket adds the real flow (resolve the practice item, use its
   * stored hidden test cases, record the attempt in Progress Sync).
   *
   * When `context` is `mock-exam`, the full `CodeExecutionResult` from `execution/` is reduced to
   * a verdict-free `MockExamRunResult` here, before it ever reaches the controller — so a student
   * cannot read pass/fail off the network response mid-attempt (design rule #5). `execution/`
   * stays context-agnostic; the withholding is this module's responsibility.
   */
  runCode(request: CodeExecutionRequest, context?: 'practice'): Promise<CodeExecutionResult>;
  runCode(request: CodeExecutionRequest, context: 'mock-exam'): Promise<MockExamRunResult>;
  async runCode(
    request: CodeExecutionRequest,
    context: RunCodeContext = 'practice',
  ): Promise<CodeExecutionResult | MockExamRunResult> {
    const result = await this.executionService.run(request);
    return context === 'mock-exam' ? redactRunResultForMockExam(result) : result;
  }

  /**
   * @description Thin pass-through to the AI Gateway for a per-item explanation. Same
   * demo/stepping-stone caveat as `runCode`: the item's question/correct-answer text comes
   * straight from the client for now rather than a Content Bank lookup by `itemId`.
   */
  async explainItem(request: ExplanationRequest): Promise<ExplanationResult> {
    return this.aiGatewayService.explainItem(request);
  }

  async startPracticeSession(
    userId: string,
    mode: SessionMode,
    topicId?: string,
  ): Promise<StartedSession> {
    const session = await this.progressSyncService.startSession(userId, mode, topicId);
    return { id: session.id, startedAt: session.startedAt };
  }

  async completePracticeSession(userId: string, sessionId: string): Promise<void> {
    await this.progressSyncService.completeSession(userId, sessionId);
  }

  /**
   * @description Thin pass-through to `ProgressSyncService.recordDiagnosticResponses` — the
   * Initial Knowledge Graph Calculation. Maps its internal `TopicMasteryResult[]` shape to the
   * public `DiagnosticBaselineResult` API response, same pattern as `toDashboardStreak`/
   * `toWeeklyProgress` below.
   */
  async submitDiagnosticResponses(
    userId: string,
    sessionId: string,
    responses: DiagnosticResponseInput[],
  ): Promise<DiagnosticBaselineResult> {
    const topics = await this.progressSyncService.recordDiagnosticResponses(
      userId,
      sessionId,
      responses,
    );
    return { topics: topics.map(toTopicMasteryEstimate) };
  }

  /**
   * @description Assembles the Student profile overview: `identity` is now fully real
   * (`firstName`/`lastName` — docs/TO-RESOLVE.md #14 — and `email`, all from
   * `AuthService.findSafeUserById`); `program`/`university` stay `null` — no backing column exists
   * for either. `stats` is sourced from the same call plus
   * `ProgressSyncService.getStudyActivitySummary` (streak/session count). `examGoal` exposes the
   * raw `targetExamDate`/`goalLevel` pick so the Profile page's Exam Goal editor can pre-select
   * the matching option — distinct from the Dashboard's derived `countdown`.
   */
  async getProfileOverview(userId: string): Promise<StudentProfileOverview> {
    const [user, activity] = await Promise.all([
      this.authService.findSafeUserById(userId),
      this.progressSyncService.getStudyActivitySummary(userId),
    ]);

    return {
      identity: { firstName: user.firstName, lastName: user.lastName, email: user.email },
      program: null,
      university: null,
      stats: {
        studyStreakDays: activity.currentStreakDays,
        sessionCount: activity.completedSessionCount,
        memberSinceLabel: formatMemberSinceLabel(user.createdAt),
      },
      examGoal: {
        targetExamDate: user.targetExamDate ? toIsoDateOnly(user.targetExamDate) : null,
        goalLevel: user.goalLevel,
      },
    };
  }

  /**
   * @description Persists the onboarding exam-date/goal-level pick (and any later edit). Both
   * fields are independently optional — a field left `undefined` in `dto` leaves the existing
   * value untouched; `targetExamDate: null` explicitly records "haven't decided yet".
   */
  async updateExamGoal(
    userId: string,
    dto: { targetExamDate?: string | null; goalLevel?: number },
  ): Promise<void> {
    const data: { targetExamDate?: Date | null; goalLevel?: number } = {};

    if (dto.targetExamDate !== undefined) {
      data.targetExamDate =
        dto.targetExamDate === null ? null : this.parseTargetExamDate(dto.targetExamDate);
    }
    if (dto.goalLevel !== undefined) {
      data.goalLevel = dto.goalLevel;
    }

    await this.authService.updateStudentExamGoal(userId, data);
  }

  /** Rejects a date already in the past (per `STUDY_DAY_TIME_ZONE`'s calendar-day bucketing, same
   * convention the Study Streak uses) or implausibly far in the future — both indicate a client
   * bug rather than a real exam date. */
  private parseTargetExamDate(value: string): Date {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      throw new BadRequestException('targetExamDate must be a valid date');
    }

    if (toStudyDayKey(parsed) < toStudyDayKey(new Date())) {
      throw new BadRequestException('targetExamDate cannot be in the past');
    }

    const maxDate = new Date();
    maxDate.setUTCFullYear(maxDate.getUTCFullYear() + MAX_EXAM_DATE_YEARS_AHEAD);
    if (parsed.getTime() > maxDate.getTime()) {
      throw new BadRequestException(
        `targetExamDate cannot be more than ${MAX_EXAM_DATE_YEARS_AHEAD} years out`,
      );
    }

    return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
  }

  async getDashboardOverview(userId: string): Promise<StudentDashboardOverview> {
    const [activity, user] = await Promise.all([
      this.progressSyncService.getStudyActivitySummary(userId),
      this.authService.findSafeUserById(userId),
    ]);

    const countdown = toExamCountdown(user.targetExamDate, user.goalLevel, new Date());

    return {
      daysUntilExam: daysUntilExamFrom(countdown),
      goal: {
        levelLabel: topcitGoalLevelLabel(user.goalLevel),
        currentPoints: 0,
        targetPoints: 0,
        pointsToNextLevel: 0,
      },
      mission: {
        moduleLabel: null,
        isPriority: false,
        description: null,
        reasonText: null,
        activityCount: 0,
        estimatedMinutes: 0,
      },
      weeklyProgress: toWeeklyProgress(activity),
      countdown,
      streak: toDashboardStreak(activity),
      competencyProfile: {
        modules: [
          { code: 'M1', label: 'Software Dev', percent: null, status: 'none' },
          { code: 'M2', label: 'Data Management', percent: null, status: 'none' },
          { code: 'M3', label: 'Systems & Security', percent: null, status: 'none' },
          { code: 'M4', label: 'IT Business', percent: null, status: 'none' },
        ],
        focusModuleLabel: null,
        strongestModuleLabel: null,
      },
    };
  }
}

/**
 * Strips every pass/fail signal from a full execution result, leaving only compile status and raw
 * stdout/stderr per case. This is the design-rule-#5 boundary for the Mock Exam "Run" action —
 * see `MockExamRunResult`.
 */
function redactRunResultForMockExam(result: CodeExecutionResult): MockExamRunResult {
  return {
    ran: result.verdict === 'passed' || result.verdict === 'failed',
    queued: result.verdict === 'queued',
    compileOutput: result.verdict === 'compilation-error' ? result.compileOutput : null,
    cases: result.testCaseResults.map((testCase) => ({
      name: testCase.name,
      stdout: testCase.stdout,
      stderr: testCase.stderr,
      timeSeconds: testCase.timeSeconds,
    })),
  };
}

function toTopicMasteryEstimate(
  topic: TopicMasteryResult,
): DiagnosticBaselineResult['topics'][number] {
  return {
    topicId: topic.topicId,
    topicCode: topic.topicCode,
    topicName: topic.topicName,
    domainCode: topic.domainCode,
    estimate: topic.estimate,
    observationCount: topic.observationCount,
  };
}

function toDashboardStreak(activity: StudyActivitySummary): StudentDashboardOverview['streak'] {
  return {
    currentStreakDays: activity.currentStreakDays,
    activeDaysThisWeek: activity.activeDaysThisWeek,
    heatmap: activity.heatmap,
    hasData: activity.hasData,
  };
}

/** Derives the Weekly Progress card from the same activity summary the Study Streak card uses,
 * so the two never disagree about which days were active. `heatmap`'s last row is the current
 * week (Monday-first, per `StudentDashboardStreak.heatmap`'s own doc comment). `questionsPracticed`/
 * `accuracyPercent` stay honestly `0`/`null` — there's still no `ItemResponse` table to derive
 * them from. */
function toWeeklyProgress(
  activity: StudyActivitySummary,
): StudentDashboardOverview['weeklyProgress'] {
  const currentWeek = activity.heatmap[activity.heatmap.length - 1] ?? [];

  return {
    daysStudied: activity.activeDaysThisWeek,
    totalDaysInWeek: 7,
    questionsPracticed: 0,
    accuracyPercent: null,
    days: ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((label, index) => ({
      label,
      active: (currentWeek[index] ?? 0) > 0,
    })),
  };
}

/** e.g. "Sep 2026". UTC, to match `createdAt`'s `@db.Timestamptz(3)` storage — a local-time
 * getter here would shift the label relative to the stored instant right at a month boundary
 * (the same category of bug fixed in `AuthService.getMonthlyRegistrationCounts`, per
 * docs/TO-RESOLVE.md #21). */
function formatMemberSinceLabel(createdAt: Date): string {
  return createdAt.toLocaleString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/** `targetExamDate` is `@db.Date` — Prisma returns it as a UTC-midnight `Date` with no time-of-day
 * component, so a plain `toISOString().slice(0, 10)` recovers the calendar date exactly as stored.
 * Deliberately not `toStudyDayKey` (progress-sync/study-day.util.ts) — that applies
 * `STUDY_DAY_TIME_ZONE` bucketing to a *timestamp*, which would shift an already-bare calendar
 * date by a day near the Asia/Manila boundary. */
function toIsoDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}
