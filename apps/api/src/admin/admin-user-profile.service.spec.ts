import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { AuthService } from '../auth/index.js';
import { MockExamService } from '../mock-exam/index.js';
import { ProgressSyncService } from '../progress-sync/index.js';
import { ProgressInsightsService, RoadmapService } from '../roadmap/index.js';
import { AdminUserProfileService } from './admin-user-profile.service.js';

const BASE_USER = {
  id: 'user_1',
  email: 'student@example.com',
  firstName: 'Juan',
  lastName: 'Dela Cruz',
  role: 'STUDENT',
  emailVerifiedAt: null,
  targetExamDate: null,
  goalCompetencyLevel: 3,
  createdAt: new Date('2026-09-01T00:00:00Z'),
  updatedAt: new Date('2026-09-01T00:00:00Z'),
};

describe('AdminUserProfileService', () => {
  let service: AdminUserProfileService;
  let authService: { findSafeUserById: ReturnType<typeof vi.fn> };
  let progressSync: {
    getStudyActivitySummary: ReturnType<typeof vi.fn>;
    getRecentSessions: ReturnType<typeof vi.fn>;
    getLastCompletedSessionAt: ReturnType<typeof vi.fn>;
  };
  let progressInsights: { getStudyProfileRadar: ReturnType<typeof vi.fn> };
  let roadmap: { buildStudyPlan: ReturnType<typeof vi.fn> };
  let mockExam: { listOwnReportsSince: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    authService = { findSafeUserById: vi.fn().mockResolvedValue({ ...BASE_USER }) };
    progressSync = {
      getStudyActivitySummary: vi.fn().mockResolvedValue({
        currentStreakDays: 2,
        activeDaysThisWeek: 2,
        completedSessionCount: 3,
        heatmap: [],
        hasData: true,
      }),
      getRecentSessions: vi.fn().mockResolvedValue([]),
      getLastCompletedSessionAt: vi.fn().mockResolvedValue(null),
    };
    progressInsights = {
      getStudyProfileRadar: vi.fn().mockResolvedValue({
        targetPercent: 70,
        hasData: true,
        baselineLabel: 'Diagnostic baseline',
        baselineCapturedAt: null,
        lastWeekCapturedAt: new Date().toISOString(),
        axes: [
          { code: 'M1', label: 'Software Development', current: 80, baseline: 50, lastWeek: 75 },
          { code: 'M2', label: 'Data Management', current: 40, baseline: 30, lastWeek: 40 },
          {
            code: 'M3',
            label: 'Systems Architecture',
            current: null,
            baseline: null,
            lastWeek: null,
          },
        ],
      }),
    };
    roadmap = {
      buildStudyPlan: vi.fn().mockResolvedValue({
        moduleSummaries: [
          { code: 'M1', name: 'Software Development', questionsCompleted: 5, questionsTotal: 10 },
          { code: 'M2', name: 'Data Management', questionsCompleted: 0, questionsTotal: 10 },
        ],
      }),
    };
    mockExam = { listOwnReportsSince: vi.fn().mockResolvedValue([]) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminUserProfileService,
        { provide: AuthService, useValue: authService },
        { provide: ProgressSyncService, useValue: progressSync },
        { provide: ProgressInsightsService, useValue: progressInsights },
        { provide: RoadmapService, useValue: roadmap },
        { provide: MockExamService, useValue: mockExam },
      ],
    }).compile();

    service = module.get(AdminUserProfileService);
  });

  it("assembles the student's answering data from their own history", async () => {
    const profile = await service.getUserProfile('user_1');

    expect(profile.header.name).toBe('Juan Dela Cruz');
    expect(profile.domainScores).toEqual([
      { domain: 'Software Development', score: 80 },
      { domain: 'Data Management', score: 40 },
    ]);
    expect(profile.stats).toMatchObject({
      preTestScore: 40,
      currentScore: 60,
      scoreGain: 20,
      sessions: 3,
      roadmapPercent: 25,
    });
    expect(profile.strengths).toEqual(['Software Development']);
    expect(profile.focusAreas).toEqual(['Data Management']);
  });

  it('404s for a non-student account', async () => {
    authService.findSafeUserById.mockResolvedValue({ ...BASE_USER, role: 'ADMIN' });

    await expect(service.getUserProfile('user_1')).rejects.toBeInstanceOf(NotFoundException);
  });
});
