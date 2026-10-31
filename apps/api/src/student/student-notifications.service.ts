import { Injectable } from '@nestjs/common';
import type { NotificationsOverview, StudentNotificationPreferences } from '@topsprep/types';
import { AuthService } from '../auth/index.js';
import { ContentBankService } from '../content-bank/index.js';
import { MockExamService } from '../mock-exam/index.js';
import {
  NOTIFICATION_LOOKBACK_DAYS,
  NotificationsService,
  planStudentNotifications,
  topicsReachingGoal,
  type NotificationPlan,
} from '../notifications/index.js';
import { ProgressSyncService, startOfStudyWeek } from '../progress-sync/index.js';
import { targetMasteryFor } from '../roadmap/index.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
/** Mock Exam reports stay announced a little longer than other events — one per week at most. */
const MOCK_EXAM_RESULT_LOOKBACK_DAYS = 14;

/**
 * @description The student's notification bell (`/student/notifications/*`): gathers this
 * student's signals from the modules that own them — their account, sessions, mastery, Mock Exam
 * reports, and new content — and hands them to `notifications/`' rules. Reminders and updates
 * about their own study only (design rule #1).
 */
@Injectable()
export class StudentNotificationsService {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly authService: AuthService,
    private readonly progressSync: ProgressSyncService,
    private readonly mockExam: MockExamService,
    private readonly contentBank: ContentBankService,
  ) {}

  getOverview(userId: string): Promise<NotificationsOverview> {
    return this.notifications.getOverview(userId, (now) => this.buildPlan(userId, now));
  }

  markRead(userId: string, notificationId: string): Promise<void> {
    return this.notifications.markRead(userId, notificationId);
  }

  markAllRead(userId: string): Promise<void> {
    return this.notifications.markAllRead(userId);
  }

  getPreferences(userId: string): Promise<StudentNotificationPreferences> {
    return this.notifications.getPreferences(userId);
  }

  updatePreferences(
    userId: string,
    preferences: StudentNotificationPreferences,
  ): Promise<StudentNotificationPreferences> {
    return this.notifications.updatePreferences(userId, preferences);
  }

  private async buildPlan(userId: string, now: Date): Promise<NotificationPlan> {
    const user = await this.authService.findSafeUserById(userId);
    const weekStart = startOfStudyWeek(now);
    const lastWeekStart = new Date(weekStart.getTime() - 7 * MS_PER_DAY);
    const lookback = new Date(now.getTime() - NOTIFICATION_LOOKBACK_DAYS * MS_PER_DAY);
    const target = targetMasteryFor(user.goalCompetencyLevel);
    const newItemsSince = new Date(Math.max(weekStart.getTime(), user.createdAt.getTime()));

    const [
      lastStudiedAt,
      mockExamAvailable,
      mockExamResults,
      estimates,
      snapshots,
      topics,
      lastWeek,
      newItems,
    ] = await Promise.all([
      this.progressSync.getLastCompletedSessionAt(userId),
      this.mockExam.isOpenThisWeek(userId),
      this.mockExam.listOwnReportsSince(
        userId,
        new Date(now.getTime() - MOCK_EXAM_RESULT_LOOKBACK_DAYS * MS_PER_DAY),
      ),
      this.progressSync.getMasteryEstimates(userId),
      this.progressSync.getMasterySnapshots(userId),
      this.contentBank.listSyllabusTopicsInOrder(),
      this.progressSync.getAnswerStatsSince(userId, lastWeekStart, weekStart),
      this.contentBank.listItemsCreatedSince(newItemsSince),
    ]);

    const topicNames = new Map(topics.map((topic) => [topic.id, topic.name]));
    const reached = topicsReachingGoal(
      snapshots,
      new Map(estimates.map((estimate) => [estimate.topicId, estimate.estimate])),
      target,
      lookback,
    );
    // Stand-in for the old Diagnostic-completion signal (that mode is gone from the schema) —
    // "has the student practiced at all yet", from the same `estimates` already fetched above.
    const hasDiagnostic = estimates.length > 0;

    return planStudentNotifications({
      now,
      accountCreatedAt: user.createdAt,
      hasDiagnostic,
      lastStudiedAt,
      targetExamDate: user.targetExamDate,
      mockExamAvailable,
      mockExamResults,
      targetPercent: Math.round(target * 100),
      topicsAtGoal: reached.map((topic) => ({
        topicId: topic.topicId,
        topicName: topicNames.get(topic.topicId) ?? 'a topic',
        masteryPercent: Math.round(topic.estimate * 100),
        reachedAt: topic.reachedAt,
      })),
      lastWeek,
      newItemsThisWeek:
        newItems.length > 0
          ? {
              count: newItems.length,
              latestAt: new Date(Math.max(...newItems.map((item) => item.createdAt.getTime()))),
            }
          : null,
    });
  }
}
