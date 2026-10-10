import { Injectable } from '@nestjs/common';
import type { NotificationsOverview } from '@topsprep/types';
import { AuthService } from '../auth/index.js';
import { ContentBankService } from '../content-bank/index.js';
import { MockExamService } from '../mock-exam/index.js';
import {
  NOTIFICATION_LOOKBACK_DAYS,
  NotificationsService,
  planAdminNotifications,
  type NotificationPlan,
} from '../notifications/index.js';
import { ProgressSyncService } from '../progress-sync/index.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * @description The admin's notification bell (`/admin/notifications/*`): platform events gathered
 * from the modules that own them — new items, new students, Mock Exam submissions (aggregate
 * scores only), the review queue, AI grading failures, and whether the Mock Exam pool can still
 * assemble a paper.
 */
@Injectable()
export class AdminNotificationsService {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly authService: AuthService,
    private readonly contentBank: ContentBankService,
    private readonly progressSync: ProgressSyncService,
    private readonly mockExam: MockExamService,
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

  private async buildPlan(userId: string, now: Date): Promise<NotificationPlan> {
    const since = new Date(now.getTime() - NOTIFICATION_LOOKBACK_DAYS * MS_PER_DAY);
    const [admin, itemsAdded, registrations, mockExamReports, pendingReview, ungraded, poolReady] =
      await Promise.all([
        this.authService.findSafeUserById(userId),
        this.contentBank.listItemsCreatedSince(since),
        this.authService.listStudentsRegisteredSince(since),
        this.mockExam.listReportsSince(since),
        this.contentBank.getPendingReviewSummary(),
        this.progressSync.listUngradedResponseTimesSince(since),
        this.mockExam.isPaperPoolReady(),
      ]);

    return planAdminNotifications({
      now,
      accountCreatedAt: admin.createdAt,
      itemsAdded,
      registrations: registrations.map((student) => ({
        createdAt: student.createdAt,
        displayName:
          [student.firstName, student.lastName].filter(Boolean).join(' ') || student.email,
      })),
      mockExamReports,
      pendingReview,
      ungradedResponses: ungraded,
      mockExamPoolReady: poolReady,
    });
  }
}
