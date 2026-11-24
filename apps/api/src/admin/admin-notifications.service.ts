import { Injectable } from '@nestjs/common';
import { Role } from '@topsprep/db';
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
 * from the modules that own them — new students, Mock Exam submissions (aggregate
 * scores only), the review queue, AI grading failures, and whether the Mock Exam pool can still
 * assemble a paper. Content Bank changes arrive separately, pushed by `AdminContentBankService`.
 *
 * An Admin reviewer works on questions only, so their bell leaves out students, Mock Exam results
 * and grading failures: those are never even read for them.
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

  getOverview(userId: string, role: Role): Promise<NotificationsOverview> {
    return this.notifications.getOverview(userId, (now) => this.buildPlan(now, role));
  }

  markRead(userId: string, notificationId: string): Promise<void> {
    return this.notifications.markRead(userId, notificationId);
  }

  markAllRead(userId: string): Promise<void> {
    return this.notifications.markAllRead(userId);
  }

  private async buildPlan(now: Date, role: Role): Promise<NotificationPlan> {
    const isAdmin = role === Role.ADMIN;
    const since = new Date(now.getTime() - NOTIFICATION_LOOKBACK_DAYS * MS_PER_DAY);
    const [registrations, mockExamReports, pendingReview, ungraded, poolReady] = await Promise.all([
      isAdmin ? this.authService.listStudentsRegisteredSince(since) : [],
      isAdmin ? this.mockExam.listReportsSince(since) : [],
      this.contentBank.getPendingReviewSummary(),
      isAdmin ? this.progressSync.listUngradedResponseTimesSince(since) : [],
      this.mockExam.isPaperPoolReady(),
    ]);

    return planAdminNotifications({
      now,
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
