import { Role } from '@topsprep/db';
import { vi } from 'vitest';
import type { AuthService } from '../auth/index.js';
import type { ContentBankService } from '../content-bank/index.js';
import type { MockExamService } from '../mock-exam/index.js';
import type { NotificationPlan, NotificationsService } from '../notifications/index.js';
import type { ProgressSyncService } from '../progress-sync/index.js';
import { AdminNotificationsService } from './admin-notifications.service.js';

const NOW = new Date('2026-11-24T04:00:00Z');
const RECENTLY = new Date('2026-11-23T04:00:00Z');

describe('AdminNotificationsService — by role', () => {
  const authService = { listStudentsRegisteredSince: vi.fn() };
  const mockExam = { listReportsSince: vi.fn(), isPaperPoolReady: vi.fn() };
  const progressSync = { listUngradedResponseTimesSince: vi.fn() };
  let plan: NotificationPlan;
  let service: AdminNotificationsService;

  beforeEach(() => {
    vi.clearAllMocks();
    authService.listStudentsRegisteredSince.mockResolvedValue([
      { createdAt: RECENTLY, firstName: 'Juan', lastName: 'Cruz', email: 'juan@example.com' },
    ]);
    mockExam.listReportsSince.mockResolvedValue([
      { generatedAt: RECENTLY, projectedScore: 600, readinessLevel: 4 },
    ]);
    mockExam.isPaperPoolReady.mockResolvedValue(false);
    progressSync.listUngradedResponseTimesSince.mockResolvedValue([RECENTLY]);

    const notifications = {
      getOverview: vi.fn(
        async (_userId: string, buildPlan: (now: Date) => Promise<NotificationPlan>) => {
          plan = await buildPlan(NOW);
          return { items: [] };
        },
      ),
    };
    service = new AdminNotificationsService(
      notifications as unknown as NotificationsService,
      authService as unknown as AuthService,
      {
        getPendingReviewSummary: vi
          .fn()
          .mockResolvedValue({ count: 2, latestSubmittedAt: RECENTLY }),
      } as unknown as ContentBankService,
      progressSync as unknown as ProgressSyncService,
      mockExam as unknown as MockExamService,
    );
  });

  it('tells an Admin about students, Mock Exams, grading and the question bank', async () => {
    await service.getOverview('admin_1', Role.ADMIN);

    expect(plan.drafts.map((draft) => draft.kind).sort()).toEqual([
      'GRADING_FAILURES',
      'MOCK_EXAM_POOL_LOW',
      'MOCK_EXAM_SUBMITTED',
      'REVIEW_QUEUE_PENDING',
      'STUDENTS_REGISTERED',
    ]);
  });

  it('tells an Admin reviewer about the question bank only, without reading student data', async () => {
    await service.getOverview('reviewer_1', Role.ADMIN_REVIEWER);

    expect(plan.drafts.map((draft) => draft.kind).sort()).toEqual([
      'MOCK_EXAM_POOL_LOW',
      'REVIEW_QUEUE_PENDING',
    ]);
    expect(authService.listStudentsRegisteredSince).not.toHaveBeenCalled();
    expect(mockExam.listReportsSince).not.toHaveBeenCalled();
    expect(progressSync.listUngradedResponseTimesSince).not.toHaveBeenCalled();
  });
});
