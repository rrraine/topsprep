import { Injectable } from '@nestjs/common';
import type { SessionMode } from '@topsprep/db';
import type {
  CodeExecutionRequest,
  CodeExecutionResult,
  MockExamRunResult,
  RunCodeContext,
  StudentDashboardOverview,
  StudentProfileOverview,
} from '@topsprep/types';
import { AuthService } from '../auth/index.js';
import { ExecutionService } from '../execution/index.js';
import { ProgressSyncService, type StudyActivitySummary } from '../progress-sync/index.js';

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
   * @description Assembles the Student profile overview: identity/program/university stay
   * `null` (no backing column yet — same honest-omission pattern as the dashboard overview) while
   * `stats` is now real, sourced from `AuthService.findSafeUserById` (member-since) and
   * `ProgressSyncService.getStudyActivitySummary` (streak/session count).
   */
  async getProfileOverview(userId: string): Promise<StudentProfileOverview> {
    const [user, activity] = await Promise.all([
      this.authService.findSafeUserById(userId),
      this.progressSyncService.getStudyActivitySummary(userId),
    ]);

    return {
      identity: { firstName: null, lastName: null, email: user.email },
      program: null,
      university: null,
      stats: {
        studyStreakDays: activity.currentStreakDays,
        sessionCount: activity.completedSessionCount,
        memberSinceLabel: formatMemberSinceLabel(user.createdAt),
      },
    };
  }

  async getDashboardOverview(userId: string): Promise<StudentDashboardOverview> {
    const activity = await this.progressSyncService.getStudyActivitySummary(userId);

    return {
      daysUntilExam: null,
      goal: {
        levelLabel: null,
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
      countdown: {
        days: 0,
        hours: 0,
        minutes: 0,
        examDateLabel: null,
        goalLevelLabel: null,
      },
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
