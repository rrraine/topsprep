import { Injectable, NotFoundException } from '@nestjs/common';
import { Role } from '@topsprep/db';
import type {
  UserProfileDetail,
  UserProfileHeader,
  UserProfileRecentSession,
} from '@topsprep/types';
import { AuthService } from '../auth/index.js';
import { MockExamService } from '../mock-exam/index.js';
import { formatNotificationTimestamp } from '../notifications/index.js';
import { ProgressSyncService, startOfStudyWeek } from '../progress-sync/index.js';
import { ProgressInsightsService, RoadmapService } from '../roadmap/index.js';

const MS_PER_WEEK = 7 * 24 * 60 * 60 * 1000;
// Enough completed sessions to cover a pilot-length enrollment's weekly buckets.
const SESSION_HISTORY_LIMIT = 500;
const RECENT_WEEKS_LIMIT = 5;
const WEEKLY_ACTIVITY_LIMIT = 8;
const SCORE_HISTORY_LIMIT = 5;
const FOCUS_AREA_LIMIT = 2;

const DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Manila',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

/**
 * Assembles the Admin's Single User Profile (`GET /admin/users/:id`): account info plus the
 * student's answering data — mastery, scores, sessions, activity — for overview purposes. Students
 * agree to this view at sign-up (the Student app's `/terms` page; PREPCIT-SRS.md Security NFR).
 * Every figure is the student's own history, never compared to other students (design rule #1).
 */
@Injectable()
export class AdminUserProfileService {
  constructor(
    private readonly authService: AuthService,
    private readonly progressSync: ProgressSyncService,
    private readonly progressInsights: ProgressInsightsService,
    private readonly roadmap: RoadmapService,
    private readonly mockExam: MockExamService,
  ) {}

  async getUserProfile(userId: string): Promise<UserProfileDetail> {
    const user = await this.authService.findSafeUserById(userId);
    // Admin accounts aren't students — User Management has no profile page for them.
    if (user.role !== Role.STUDENT) throw new NotFoundException('User not found');

    const header: UserProfileHeader = {
      id: user.id,
      name: [user.firstName, user.lastName].filter(Boolean).join(' ') || user.email,
      email: user.email,
      studentId: '',
      program: '',
      year: '',
      level: null,
      status: 'active', // no suspension column exists yet
      enrolledLabel: DATE_FORMATTER.format(user.createdAt),
      lastActiveLabel: '—',
    };

    const now = new Date();
    const [radar, plan, activity, sessions, reports, lastActiveAt] = await Promise.all([
      this.progressInsights.getStudyProfileRadar(userId, user.goalCompetencyLevel),
      this.roadmap.buildStudyPlan(userId, {
        goalCompetencyLevel: user.goalCompetencyLevel,
        daysUntilExam: null,
        studyDaysUntilExam: null,
        // The Admin profile shows the student's full ranking regardless of exam timing — it's a
        // record of their mastery, not the student-facing recommendation surface this flag gates.
        examHasPassed: false,
      }),
      this.progressSync.getStudyActivitySummary(userId),
      this.progressSync.getRecentSessions(userId, SESSION_HISTORY_LIMIT),
      this.mockExam.listOwnReportsSince(userId, new Date(0)),
      this.progressSync.getLastCompletedSessionAt(userId),
    ]);

    // Mastery percent (0–100) per TOPCIT subject; the Pre-Test/Current scores are their means.
    const scored = radar.axes.filter((axis) => axis.current !== null);
    const baselined = radar.axes.filter((axis) => axis.baseline !== null);
    const currentScore = mean(scored.map((axis) => axis.current ?? 0));
    const preTestScore = mean(baselined.map((axis) => axis.baseline ?? 0));
    const scoreGain = baselined.length > 0 ? currentScore - preTestScore : 0;

    // Weeks are Monday–Sunday study weeks (Asia/Manila), numbered from the enrollment week.
    const firstWeek = startOfStudyWeek(user.createdAt).getTime();
    const weekNumberOf = (instant: Date): number =>
      Math.round((startOfStudyWeek(instant).getTime() - firstWeek) / MS_PER_WEEK) + 1;
    const totalWeeks = weekNumberOf(now);
    const byWeek = new Map<number, UserProfileRecentSession>();
    for (const session of sessions) {
      const week = weekNumberOf(session.completedAt);
      const entry = byWeek.get(week) ?? { week: String(week), sessionCount: 0, examScore: null };
      entry.sessionCount += 1;
      // Sessions arrive newest first — keep the week's latest Mock Exam score.
      if (session.projectedScore !== null && entry.examScore === null) {
        entry.examScore = session.projectedScore;
      }
      byWeek.set(week, entry);
    }
    const weeks = [...byWeek.entries()].sort(([a], [b]) => b - a).map(([, entry]) => entry);
    const activeWeeks = weeks.length;

    const reportsOldestFirst = [...reports].reverse();
    const roadmapCompleted = sum(plan.moduleSummaries.map((m) => m.questionsCompleted));
    const roadmapTotal = sum(plan.moduleSummaries.map((m) => m.questionsTotal));
    const weakestFirst = [...scored].sort((a, b) => (a.current ?? 0) - (b.current ?? 0));

    return {
      header: {
        ...header,
        lastActiveLabel: lastActiveAt ? formatNotificationTimestamp(lastActiveAt, now) : '—',
      },
      stats: {
        preTestScore,
        currentScore,
        scoreGain,
        sessions: activity.completedSessionCount,
        mockExams: reports.length,
        roadmapPercent: roadmapTotal > 0 ? Math.round((roadmapCompleted / roadmapTotal) * 100) : 0,
        activeWeeks,
        totalWeeks,
      },
      domainScores: scored.map((axis) => ({ domain: axis.label, score: axis.current ?? 0 })),
      strengths: scored
        .filter((axis) => (axis.current ?? 0) >= radar.targetPercent)
        .map((axis) => axis.label),
      focusAreas: weakestFirst
        .filter((axis) => (axis.current ?? 0) < radar.targetPercent)
        .slice(0, FOCUS_AREA_LIMIT)
        .map((axis) => axis.label),
      scoreTrajectory: reportsOldestFirst.map((report) => ({
        label: DATE_FORMATTER.format(report.submittedAt),
        value: report.projectedScore,
      })),
      scoreHistory: reportsOldestFirst
        .map((report, index) => {
          const previous = reportsOldestFirst[index - 1];
          return {
            label: DATE_FORMATTER.format(report.submittedAt),
            score: report.projectedScore,
            delta: previous ? report.projectedScore - previous.projectedScore : null,
          };
        })
        .slice(-SCORE_HISTORY_LIMIT)
        .reverse(),
      roadmapProgress: plan.moduleSummaries.map((module) => ({
        domain: module.name,
        completed: module.questionsCompleted,
        total: module.questionsTotal,
      })),
      studyInfo: {
        assessmentStatus:
          radar.hasData && radar.baselineLabel === 'Diagnostic baseline'
            ? 'Pre-Test completed'
            : 'Not yet assessed',
        overallReadinessLabel: reports[0]?.readinessLabel ?? '—',
        scoreGainLabel:
          baselined.length > 0
            ? `${preTestScore} → ${currentScore} (${scoreGain >= 0 ? '+' : ''}${scoreGain})`
            : '—',
        activeWeeksLabel: `${activeWeeks} of ${totalWeeks} ${totalWeeks === 1 ? 'week' : 'weeks'}`,
        studyStreakLabel:
          activity.currentStreakDays > 0
            ? `${activity.currentStreakDays}-day streak`
            : 'No active streak',
        totalSessionsLabel: `${activity.completedSessionCount} ${
          activity.completedSessionCount === 1 ? 'session' : 'sessions'
        }`,
      },
      recentSessions: weeks.slice(0, RECENT_WEEKS_LIMIT),
      weeklyActivity: weeks.slice(0, WEEKLY_ACTIVITY_LIMIT),
    };
  }
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

/** Rounded mean, `0` for an empty list. */
function mean(values: number[]): number {
  return values.length > 0 ? Math.round(sum(values) / values.length) : 0;
}
