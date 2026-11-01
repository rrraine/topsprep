import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { vi } from 'vitest';
import { AiGatewayService } from '../ai-gateway/index.js';
import { AuthService } from '../auth/index.js';
import { AppConfigService } from '../config/index.js';
import { ContentBankService, GradingService, PreAssessmentService } from '../content-bank/index.js';
import { ExecutionService } from '../execution/index.js';
import { ProgressSyncService } from '../progress-sync/index.js';
import { RedisRateLimiterService } from '../redis/index.js';
import { MockExamService } from '../mock-exam/index.js';
import { ProgressInsightsService, RoadmapService } from '../roadmap/index.js';
import { SupportService } from '../support/index.js';
import { StudentService } from './student.service.js';

describe('StudentService', () => {
  let service: StudentService;
  let authService: {
    findSafeUserById: ReturnType<typeof vi.fn>;
    updateStudentExamGoal: ReturnType<typeof vi.fn>;
    getModuleStatus: ReturnType<typeof vi.fn>;
  };
  let progressSyncService: {
    getStudyActivitySummary: ReturnType<typeof vi.fn>;
    startSession: ReturnType<typeof vi.fn>;
    completeSession: ReturnType<typeof vi.fn>;
    recordPreAssessmentResult: ReturnType<typeof vi.fn>;
    getPreAssessmentResult: ReturnType<typeof vi.fn>;
    assertPracticeSessionOpen: ReturnType<typeof vi.fn>;
    recordPracticeResponse: ReturnType<typeof vi.fn>;
    routeNextItemIds: ReturnType<typeof vi.fn>;
    recordServedItems: ReturnType<typeof vi.fn>;
    getAnswerStatsSince: ReturnType<typeof vi.fn>;
    getRecentSessions: ReturnType<typeof vi.fn>;
    hasCompletedSessionSince: ReturnType<typeof vi.fn>;
  };
  let mockExamService: {
    getLatestProjectedScore: ReturnType<typeof vi.fn>;
    getScoreChangeSincePrevious: ReturnType<typeof vi.fn>;
    getBenchmark: ReturnType<typeof vi.fn>;
  };
  let progressInsightsService: {
    getKnowledgeMap: ReturnType<typeof vi.fn>;
    getStudyProfileRadar: ReturnType<typeof vi.fn>;
  };
  let contentBankService: {
    getGradableItem: ReturnType<typeof vi.fn>;
    getStudentItem: ReturnType<typeof vi.fn>;
    getStudentItems: ReturnType<typeof vi.fn>;
    getAuthoredExplanation: ReturnType<typeof vi.fn>;
    getCachedExplanation: ReturnType<typeof vi.fn>;
    cacheExplanation: ReturnType<typeof vi.fn>;
  };
  let preAssessmentService: {
    getStudentView: ReturnType<typeof vi.fn>;
    grade: ReturnType<typeof vi.fn>;
  };
  let gradingService: { grade: ReturnType<typeof vi.fn> };
  let roadmapService: { buildStudyPlan: ReturnType<typeof vi.fn> };
  let rateLimiter: { checkAndIncrement: ReturnType<typeof vi.fn> };
  let executionService: { run: ReturnType<typeof vi.fn> };
  let aiGatewayService: {
    explainItem: ReturnType<typeof vi.fn>;
  };
  let supportService: { submitProblemReport: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    authService = {
      findSafeUserById: vi.fn().mockResolvedValue({
        id: 'user_1',
        email: 'student@example.com',
        firstName: null,
        lastName: null,
        role: 'STUDENT',
        targetExamDate: null,
        goalCompetencyLevel: null,
        createdAt: new Date('2026-09-01T00:00:00Z'),
        updatedAt: new Date('2026-09-01T00:00:00Z'),
      }),
      updateStudentExamGoal: vi.fn(),
      getModuleStatus: vi.fn().mockReturnValue({ module: 'auth', ready: true }),
    };
    progressSyncService = {
      getStudyActivitySummary: vi.fn(),
      startSession: vi.fn(),
      completeSession: vi.fn(),
      recordPreAssessmentResult: vi.fn(),
      getPreAssessmentResult: vi.fn().mockResolvedValue(null),
      assertPracticeSessionOpen: vi.fn(),
      recordPracticeResponse: vi.fn(),
      routeNextItemIds: vi.fn(),
      recordServedItems: vi.fn().mockResolvedValue(undefined),
      getAnswerStatsSince: vi.fn().mockResolvedValue({ answered: 0, graded: 0, correct: 0 }),
      getRecentSessions: vi.fn().mockResolvedValue([]),
      hasCompletedSessionSince: vi.fn().mockResolvedValue(false),
    };
    mockExamService = {
      getLatestProjectedScore: vi.fn().mockResolvedValue(null),
      getScoreChangeSincePrevious: vi
        .fn()
        .mockResolvedValue({ changePoints: null, sinceLabel: null }),
      getBenchmark: vi.fn().mockResolvedValue(null),
    };
    progressInsightsService = {
      getKnowledgeMap: vi.fn(),
      getStudyProfileRadar: vi.fn().mockResolvedValue({
        targetPercent: 70,
        hasData: false,
        baselineLabel: 'First recorded',
        baselineCapturedAt: null,
        lastWeekCapturedAt: '2026-10-03T00:00:00.000Z',
        axes: (['M1', 'M2', 'M3', 'M4'] as const).map((code) => ({
          code,
          label: code,
          current: null,
          baseline: null,
          lastWeek: null,
        })),
      }),
    };
    contentBankService = {
      getGradableItem: vi.fn(),
      getGradableItems: vi.fn().mockResolvedValue([]),
      getStudentItem: vi.fn(),
      getStudentItems: vi.fn(),
      getAuthoredExplanation: vi.fn().mockResolvedValue(null),
      getCachedExplanation: vi.fn().mockResolvedValue(null),
      cacheExplanation: vi.fn(),
    };
    gradingService = { grade: vi.fn() };
    preAssessmentService = { getStudentView: vi.fn(), grade: vi.fn() };
    roadmapService = {
      buildStudyPlan: vi.fn().mockResolvedValue({
        priority: {
          topicId: null,
          topicName: null,
          moduleLabel: null,
          competencyPercent: null,
          reasonText: null,
          recommendedTopicCount: 0,
          estimatedMinutes: 0,
        },
        moduleSummaries: [],
        topics: [],
        totalQuestions: 0,
        totalPoints: 0,
        todayQueue: [],
        weekdayLessonCount: 0,
        weeklyFocus: [],
      }),
    };
    rateLimiter = {
      checkAndIncrement: vi.fn().mockResolvedValue({ isBlocked: false, timeToBlockExpire: 0 }),
    };
    executionService = { run: vi.fn() };
    aiGatewayService = {
      explainItem: vi.fn(),
    };
    supportService = { submitProblemReport: vi.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StudentService,
        { provide: AuthService, useValue: authService },
        { provide: ExecutionService, useValue: executionService },
        { provide: ProgressSyncService, useValue: progressSyncService },
        { provide: AiGatewayService, useValue: aiGatewayService },
        { provide: ContentBankService, useValue: contentBankService },
        { provide: GradingService, useValue: gradingService },
        { provide: PreAssessmentService, useValue: preAssessmentService },
        { provide: RoadmapService, useValue: roadmapService },
        { provide: RedisRateLimiterService, useValue: rateLimiter },
        { provide: AppConfigService, useValue: { isTest: false, aiModel: 'gemini-2.5-flash' } },
        { provide: MockExamService, useValue: mockExamService },
        { provide: ProgressInsightsService, useValue: progressInsightsService },
        { provide: SupportService, useValue: supportService },
      ],
    }).compile();

    service = module.get<StudentService>(StudentService);
  });

  describe('submitPracticeResponse', () => {
    const mcqItem = {
      id: 'item_1',
      topicId: 'topic_a',
      type: 'MULTIPLE_CHOICE',
      question: 'Which data structure is FIFO?',
      explanation: 'A queue removes the oldest element first.',
      content: {
        type: 'multiple-choice',
        data: {
          options: [
            { id: 'A', text: 'Stack' },
            { id: 'B', text: 'Queue' },
          ],
          answer: 'B',
        },
      },
    };
    const graded = {
      status: 'graded',
      pointsAwarded: 5,
      maxPoints: 5,
      isCorrect: true,
      methods: ['exact-match'],
      rubric: [],
      matchedAnswers: [],
      testCases: null,
      feedback: null,
    };

    beforeEach(() => {
      contentBankService.getGradableItem.mockResolvedValue(mcqItem);
      gradingService.grade.mockResolvedValue(graded);
      progressSyncService.recordPracticeResponse.mockResolvedValue({
        topicId: 'topic_a',
        topicCode: '1.1.1.1',
        topicName: 'Topic A',
        domainCode: 'TECHNOLOGY',
        estimate: 0.64,
        observationCount: 3,
      });
    });

    it('checks the session before grading, grades server-side, and reveals the key', async () => {
      const result = await service.submitPracticeResponse('user_1', 'session_1', 'item_1', {
        type: 'multiple-choice',
        selectedOptionId: 'B',
      });

      expect(progressSyncService.assertPracticeSessionOpen).toHaveBeenCalledWith(
        'user_1',
        'session_1',
        'topic_a',
      );
      expect(progressSyncService.recordPracticeResponse).toHaveBeenCalledWith(
        expect.objectContaining({
          topicId: 'topic_a',
          countsTowardMastery: true,
          isCorrect: true,
          pointsAwarded: 5,
          responsePayload: { type: 'multiple-choice', selectedOptionId: 'B' },
        }),
      );
      expect(result.reveal.correctOptionId).toBe('B');
      expect(result.explanation).toBe(mcqItem.explanation);
      expect(result.mastery).toMatchObject({ topicId: 'topic_a', estimate: 0.64 });
      // MCQ never reaches the AI, so it never spends the per-account AI budget.
      expect(rateLimiter.checkAndIncrement).not.toHaveBeenCalled();
    });

    it('never grades an answer for a session that fails the open-session check', async () => {
      progressSyncService.assertPracticeSessionOpen.mockRejectedValue(
        new BadRequestException('Session is not in progress'),
      );

      await expect(
        service.submitPracticeResponse('user_1', 'session_1', 'item_1', {
          type: 'multiple-choice',
          selectedOptionId: 'B',
        }),
      ).rejects.toThrow(BadRequestException);
      expect(gradingService.grade).not.toHaveBeenCalled();
    });

    it('rejects an answer shaped for a different item type', async () => {
      await expect(
        service.submitPracticeResponse('user_1', 'session_1', 'item_1', {
          type: 'description',
          text: 'An essay',
        }),
      ).rejects.toThrow(BadRequestException);
      expect(gradingService.grade).not.toHaveBeenCalled();
    });

    it('charges the AI budget for an AI-gradable type and stops when it is exhausted', async () => {
      contentBankService.getGradableItem.mockResolvedValue({
        ...mcqItem,
        type: 'DESCRIPTIVE',
        content: { type: 'description', data: { leniencyLevel: 'standard' } },
      });
      rateLimiter.checkAndIncrement.mockResolvedValue({ isBlocked: true, timeToBlockExpire: 120 });

      await expect(
        service.submitPracticeResponse('user_1', 'session_1', 'item_1', {
          type: 'description',
          text: 'Encapsulation hides internal state behind an interface.',
        }),
      ).rejects.toThrow(/try again/);
      expect(gradingService.grade).not.toHaveBeenCalled();
    });

    it('counts Description responses toward mastery', async () => {
      contentBankService.getGradableItem.mockResolvedValue({
        ...mcqItem,
        type: 'DESCRIPTIVE',
        content: { type: 'description', data: { leniencyLevel: 'standard' } },
      });
      progressSyncService.recordPracticeResponse.mockResolvedValue(null);

      const result = await service.submitPracticeResponse('user_1', 'session_1', 'item_1', {
        type: 'description',
        text: 'Encapsulation hides internal state behind an interface.',
      });

      expect(progressSyncService.recordPracticeResponse).toHaveBeenCalledWith(
        expect.objectContaining({ countsTowardMastery: true }),
      );
      expect(result.mastery).toBeNull();
      expect(result.reveal.modelAnswer).toBe(mcqItem.explanation);
    });
  });

  describe('revealPracticeItem', () => {
    it('records a peek as a 0-point miss that counts toward mastery, then reveals the key', async () => {
      contentBankService.getGradableItem.mockResolvedValue({
        id: 'item_1',
        topicId: 'topic_a',
        type: 'MULTIPLE_CHOICE',
        question: 'Q',
        explanation: 'Because.',
        content: {
          type: 'multiple-choice',
          data: { options: [{ id: 'A', text: 'x' }], answer: 'A' },
        },
      });
      progressSyncService.recordPracticeResponse.mockResolvedValue(null);

      const result = await service.revealPracticeItem('user_1', 'session_1', 'item_1');

      expect(progressSyncService.assertPracticeSessionOpen).toHaveBeenCalledWith(
        'user_1',
        'session_1',
        'topic_a',
      );
      expect(progressSyncService.recordPracticeResponse).toHaveBeenCalledWith(
        expect.objectContaining({ isCorrect: false, pointsAwarded: 0, countsTowardMastery: true }),
      );
      expect(result.grading).toMatchObject({ methods: ['revealed'], pointsAwarded: 0 });
      expect(result.reveal.correctOptionId).toBe('A');
    });
  });

  describe('getNextPracticeItems', () => {
    it("routes against the student's goal and serves the items without answer keys", async () => {
      authService.findSafeUserById.mockResolvedValue({ id: 'user_1', goalCompetencyLevel: 5 });
      progressSyncService.routeNextItemIds.mockResolvedValue({
        itemIds: ['i1', 'i2'],
        exhausted: false,
      });
      contentBankService.getStudentItems.mockResolvedValue([{ id: 'i1' }, { id: 'i2' }]);

      const result = await service.getNextPracticeItems('user_1', 'session_1', 2, ['i0']);

      expect(progressSyncService.routeNextItemIds).toHaveBeenCalledWith({
        userId: 'user_1',
        sessionId: 'session_1',
        count: 2,
        servedItemIds: ['i0'],
        targetMastery: 0.9,
      });
      expect(contentBankService.getStudentItems).toHaveBeenCalledWith(['i1', 'i2']);
      expect(progressSyncService.recordServedItems).toHaveBeenCalledWith('user_1', 'session_1', [
        'i1',
        'i2',
      ]);
      expect(result).toEqual({ items: [{ id: 'i1' }, { id: 'i2' }], exhausted: false });
    });
  });

  describe('startPracticeSession', () => {
    it('never starts a Mock Exam through the generic route (weekly limit bypass)', async () => {
      await expect(service.startPracticeSession('user_1', 'MOCK_EXAM' as never)).rejects.toThrow(
        BadRequestException,
      );
      expect(progressSyncService.startSession).not.toHaveBeenCalled();
    });

    it('never starts a DIAGNOSTIC session (the pre-assessment has its own route)', async () => {
      await expect(service.startPracticeSession('user_1', 'DIAGNOSTIC' as never)).rejects.toThrow(
        BadRequestException,
      );
      expect(progressSyncService.startSession).not.toHaveBeenCalled();
    });
  });

  describe('getPracticeAreaOverview', () => {
    it('lists recent sessions per mode and recommends Zen until it’s done this week', async () => {
      progressSyncService.getRecentSessions.mockResolvedValue([
        {
          id: 'mock_1',
          mode: 'MOCK_EXAM',
          completedAt: new Date('2026-10-09T03:00:00Z'),
          topicName: null,
          projectedScore: 455,
          answered: 60,
          graded: 60,
          correct: 30,
        },
        {
          id: 'study_1',
          mode: 'STUDY_AREA',
          completedAt: new Date('2026-10-08T03:00:00Z'),
          topicName: 'Normalization',
          projectedScore: null,
          answered: 8,
          graded: 8,
          correct: 6,
        },
        {
          id: 'zen_1',
          mode: 'ZEN',
          completedAt: new Date('2026-10-07T03:00:00Z'),
          topicName: null,
          projectedScore: null,
          answered: 2,
          graded: 0,
          correct: 0,
        },
      ]);

      const overview = await service.getPracticeAreaOverview('user_1');

      expect(overview.isZenModeRecommended).toBe(true);
      expect(overview.recentSessions).toEqual([
        {
          id: 'mock_1',
          label: 'TOPCIT Mock Exam · 455 / 1000',
          mode: 'Mock Exam',
          dateLabel: 'Oct 9, 2026',
          questionCount: 60,
          accuracyPercent: 46,
          href: '/practice/mock-exam/mock_1/result',
        },
        {
          id: 'study_1',
          label: 'Normalization',
          mode: 'Study Area',
          dateLabel: 'Oct 8, 2026',
          questionCount: 8,
          accuracyPercent: 75,
          href: '/sessions/study_1/results',
        },
        {
          id: 'zen_1',
          label: 'Mixed practice',
          mode: 'Zen Mode',
          dateLabel: 'Oct 7, 2026',
          questionCount: 2,
          accuracyPercent: null,
          href: '/sessions/zen_1/results',
        },
      ]);
    });
  });

  describe('getStudyPlanOverview', () => {
    it("hands the roadmap the student's goal level and days to exam", async () => {
      authService.findSafeUserById.mockResolvedValue({
        id: 'user_1',
        targetExamDate: null,
        goalCompetencyLevel: 4,
        createdAt: new Date('2026-09-01T00:00:00Z'),
      });
      roadmapService.buildStudyPlan.mockResolvedValue({ topics: [] });

      await service.getStudyPlanOverview('user_1');

      expect(roadmapService.buildStudyPlan).toHaveBeenCalledWith('user_1', {
        goalCompetencyLevel: 4,
        daysUntilExam: null,
      });
    });
  });

  describe('runCode', () => {
    const request = {
      language: 'python',
      sourceCode: 'print(input())',
      testCases: [
        { stdin: '1', expectedOutput: '1', name: 'Case 1' },
        { stdin: '2', expectedOutput: '9', name: 'Case 2' },
      ],
    };

    const fullResult = {
      verdict: 'failed' as const,
      passedCount: 1,
      totalCount: 2,
      compileOutput: null,
      testCaseResults: [
        {
          name: 'Case 1',
          passed: true,
          status: 'passed' as const,
          statusLabel: 'Accepted',
          stdout: '1\n',
          stderr: '',
          timeSeconds: 0.01,
          memoryKb: 3200,
        },
        {
          name: 'Case 2',
          passed: false,
          status: 'wrong-output' as const,
          statusLabel: 'Wrong Answer',
          stdout: '2\n',
          stderr: '',
          timeSeconds: 0.02,
          memoryKb: 3200,
        },
      ],
    };

    it('returns the full execution result for a practice run', async () => {
      executionService.run.mockResolvedValue(fullResult);

      await expect(service.runCode(request)).resolves.toBe(fullResult);
      expect(executionService.run).toHaveBeenCalledWith(request);
    });

    it('redacts every pass/fail signal for a mock-exam run (design rule #5)', async () => {
      executionService.run.mockResolvedValue(fullResult);

      const result = await service.runCode(request, 'mock-exam');

      expect(result).toEqual({
        ran: true,
        queued: false,
        compileOutput: null,
        cases: [
          { name: 'Case 1', stdout: '1\n', stderr: '', timeSeconds: 0.01 },
          { name: 'Case 2', stdout: '2\n', stderr: '', timeSeconds: 0.02 },
        ],
      });
      // Nothing in the redacted shape can reveal which cases passed.
      expect(JSON.stringify(result)).not.toMatch(/passed|verdict|status/i);
    });

    it('surfaces a compilation error to a mock-exam run without any case output', async () => {
      executionService.run.mockResolvedValue({
        verdict: 'compilation-error' as const,
        passedCount: 0,
        totalCount: 2,
        compileOutput: 'SyntaxError: invalid syntax',
        testCaseResults: [],
      });

      const result = await service.runCode(request, 'mock-exam');

      expect(result).toEqual({
        ran: false,
        queued: false,
        compileOutput: 'SyntaxError: invalid syntax',
        cases: [],
      });
    });

    it('reports a queued mock-exam run so the client can let the student retry', async () => {
      executionService.run.mockResolvedValue({
        verdict: 'queued' as const,
        passedCount: 0,
        totalCount: 2,
        compileOutput: null,
        testCaseResults: [],
      });

      const result = await service.runCode(request, 'mock-exam');

      expect(result).toEqual({ ran: false, queued: true, compileOutput: null, cases: [] });
    });
  });

  describe('getProfileOverview', () => {
    it('sources identity, school and region from the real user record', async () => {
      authService.findSafeUserById.mockResolvedValue({
        id: 'user_1',
        email: 'student@example.com',
        firstName: 'Juan',
        lastName: 'Dela Cruz',
        school: 'Cebu Institute of Technology',
        region: 'VII',
        role: 'STUDENT',
        targetExamDate: null,
        goalCompetencyLevel: null,
        createdAt: new Date('2026-09-01T00:00:00Z'),
        updatedAt: new Date('2026-09-01T00:00:00Z'),
      });
      progressSyncService.getStudyActivitySummary.mockResolvedValue({
        currentStreakDays: 3,
        activeDaysThisWeek: 2,
        completedSessionCount: 5,
        heatmap: [],
        hasData: true,
      });

      const overview = await service.getProfileOverview('user_1');

      expect(overview.identity).toEqual({
        firstName: 'Juan',
        lastName: 'Dela Cruz',
        email: 'student@example.com',
      });
      // program genuinely has no backend field at all; university is `User.school`.
      expect(overview.program).toBeNull();
      expect(overview.university).toBe('Cebu Institute of Technology');
      expect(overview.region).toBe('VII');
      expect(overview.stats).toEqual({
        studyStreakDays: 3,
        sessionCount: 5,
        memberSinceLabel: 'Sep 2026',
      });
    });

    it('leaves identity name fields null before the student sets them', async () => {
      progressSyncService.getStudyActivitySummary.mockResolvedValue({
        currentStreakDays: 0,
        activeDaysThisWeek: 0,
        completedSessionCount: 0,
        heatmap: [],
        hasData: false,
      });

      const overview = await service.getProfileOverview('user_1');

      expect(overview.identity).toEqual({
        firstName: null,
        lastName: null,
        email: 'student@example.com',
      });
    });

    it("exposes the raw exam-date/goal-level pick for the Profile page's editor", async () => {
      authService.findSafeUserById.mockResolvedValue({
        id: 'user_1',
        email: 'student@example.com',
        firstName: null,
        lastName: null,
        role: 'STUDENT',
        targetExamDate: new Date('2026-11-15T00:00:00Z'),
        goalCompetencyLevel: 4,
        createdAt: new Date('2026-09-01T00:00:00Z'),
        updatedAt: new Date('2026-09-01T00:00:00Z'),
      });
      progressSyncService.getStudyActivitySummary.mockResolvedValue({
        currentStreakDays: 0,
        activeDaysThisWeek: 0,
        completedSessionCount: 0,
        heatmap: [],
        hasData: false,
      });

      const overview = await service.getProfileOverview('user_1');

      expect(overview.examGoal).toEqual({ targetExamDate: '2026-11-15', goalCompetencyLevel: 4 });
    });

    it('reports a null exam goal before the student picks one', async () => {
      progressSyncService.getStudyActivitySummary.mockResolvedValue({
        currentStreakDays: 0,
        activeDaysThisWeek: 0,
        completedSessionCount: 0,
        heatmap: [],
        hasData: false,
      });

      const overview = await service.getProfileOverview('user_1');

      expect(overview.examGoal).toEqual({ targetExamDate: null, goalCompetencyLevel: null });
    });

    it('formats a label that stays in its UTC month even right at a local-time month boundary', async () => {
      // 2026-08-31T23:00:00Z would read as September in a timezone ahead of UTC — the UTC label
      // must still say August.
      authService.findSafeUserById.mockResolvedValue({
        id: 'user_1',
        email: 'student@example.com',
        role: 'STUDENT',
        createdAt: new Date('2026-08-31T23:00:00Z'),
        updatedAt: new Date('2026-08-31T23:00:00Z'),
      });
      progressSyncService.getStudyActivitySummary.mockResolvedValue({
        currentStreakDays: 0,
        activeDaysThisWeek: 0,
        completedSessionCount: 0,
        heatmap: [],
        hasData: false,
      });

      const overview = await service.getProfileOverview('user_1');

      expect(overview.stats.memberSinceLabel).toBe('Aug 2026');
    });
  });

  describe('getDashboardOverview', () => {
    it('threads the real streak summary into the streak widget shape', async () => {
      progressSyncService.getStudyActivitySummary.mockResolvedValue({
        currentStreakDays: 4,
        activeDaysThisWeek: 3,
        completedSessionCount: 9,
        heatmap: [[1, 0, 0, 0, 0, 0, 0]],
        hasData: true,
      });

      const overview = await service.getDashboardOverview('user_1');

      expect(overview.streak).toEqual({
        currentStreakDays: 4,
        activeDaysThisWeek: 3,
        heatmap: [[1, 0, 0, 0, 0, 0, 0]],
        hasData: true,
      });
    });

    it('derives Weekly Progress from the same activity summary as the streak, so the two never disagree', async () => {
      progressSyncService.getStudyActivitySummary.mockResolvedValue({
        currentStreakDays: 1,
        activeDaysThisWeek: 2,
        completedSessionCount: 2,
        // Two 7-day weeks; the last one is "current" — Monday and Wednesday active.
        heatmap: [
          [0, 0, 0, 0, 0, 0, 0],
          [1, 0, 2, 0, 0, 0, 0],
        ],
        hasData: true,
      });

      const overview = await service.getDashboardOverview('user_1');

      expect(overview.weeklyProgress).toEqual({
        daysStudied: 2,
        totalDaysInWeek: 7,
        questionsPracticed: 0,
        accuracyPercent: null,
        days: [
          { label: 'M', active: true },
          { label: 'T', active: false },
          { label: 'W', active: true },
          { label: 'T', active: false },
          { label: 'F', active: false },
          { label: 'S', active: false },
          { label: 'S', active: false },
        ],
        todayLessonsDone: 0,
        todayLessonsPlanned: 0,
      });
    });

    it('counts today\'s Study Plan queue for the Week tab\'s "N / M lessons done today"', async () => {
      progressSyncService.getStudyActivitySummary.mockResolvedValue({
        currentStreakDays: 0,
        activeDaysThisWeek: 0,
        completedSessionCount: 0,
        heatmap: [],
        hasData: false,
      });
      roadmapService.buildStudyPlan.mockResolvedValue({
        priority: {
          topicId: null,
          topicName: null,
          moduleLabel: null,
          competencyPercent: null,
          reasonText: null,
          recommendedTopicCount: 0,
          estimatedMinutes: 0,
        },
        moduleSummaries: [],
        topics: [],
        totalQuestions: 0,
        totalPoints: 0,
        todayQueue: [
          {
            id: 'a',
            domainCode: 'M1',
            category: 'Software',
            title: 'A',
            whyText: '',
            completed: true,
            topicId: 't1',
          },
          {
            id: 'b',
            domainCode: 'M2',
            category: 'Data',
            title: 'B',
            whyText: '',
            completed: false,
            topicId: 't2',
          },
          {
            id: 'c',
            domainCode: 'M3',
            category: 'Security',
            title: 'C',
            whyText: '',
            completed: true,
            topicId: 't3',
          },
        ],
        weekdayLessonCount: 3,
        weeklyFocus: [],
      });

      const overview = await service.getDashboardOverview('user_1');

      expect(overview.weeklyProgress.todayLessonsDone).toBe(2);
      expect(overview.weeklyProgress.todayLessonsPlanned).toBe(3);
    });

    it('derives daysUntilExam, countdown, and goal.levelLabel from the same user record', async () => {
      vi.useFakeTimers().setSystemTime(new Date('2026-10-07T16:00:00Z'));
      authService.findSafeUserById.mockResolvedValue({
        id: 'user_1',
        email: 'student@example.com',
        role: 'STUDENT',
        targetExamDate: new Date('2026-10-10T00:00:00Z'),
        goalCompetencyLevel: 3,
        createdAt: new Date('2026-09-01T00:00:00Z'),
        updatedAt: new Date('2026-09-01T00:00:00Z'),
      });
      progressSyncService.getStudyActivitySummary.mockResolvedValue({
        currentStreakDays: 0,
        activeDaysThisWeek: 0,
        completedSessionCount: 0,
        heatmap: [],
        hasData: false,
      });

      const overview = await service.getDashboardOverview('user_1');

      expect(overview.daysUntilExam).toBe(overview.countdown.days);
      expect(overview.countdown.examDateLabel).toBe('Sat, Oct 10');
      expect(overview.countdown.goalLevelLabel).toBe('Level 3 — Competent');
      expect(overview.goal.levelLabel).toBe('Level 3 — Competent');

      vi.useRealTimers();
    });

    it('fills goal, mission, weekly accuracy, and the module profile from real data', async () => {
      authService.findSafeUserById.mockResolvedValue({
        id: 'user_1',
        targetExamDate: null,
        goalCompetencyLevel: 4,
        createdAt: new Date('2026-09-01T00:00:00Z'),
      });
      progressSyncService.getStudyActivitySummary.mockResolvedValue({
        currentStreakDays: 0,
        activeDaysThisWeek: 1,
        completedSessionCount: 1,
        heatmap: [],
        hasData: true,
      });
      progressSyncService.getAnswerStatsSince.mockResolvedValue({
        answered: 12,
        graded: 10,
        correct: 7,
      });
      mockExamService.getLatestProjectedScore.mockResolvedValue(455);
      roadmapService.buildStudyPlan.mockResolvedValue({
        priority: {
          topicId: 'topic_x',
          topicName: 'Normalization',
          moduleLabel: 'M2 · Data Management',
          competencyPercent: 30,
          reasonText: 'Because.',
          recommendedTopicCount: 3,
          estimatedMinutes: 60,
        },
        moduleSummaries: [],
        topics: [],
        totalQuestions: 0,
        totalPoints: 0,
        todayQueue: [],
        weekdayLessonCount: 0,
        weeklyFocus: [],
      });

      progressInsightsService.getStudyProfileRadar.mockResolvedValue({
        targetPercent: 80,
        hasData: true,
        baselineLabel: 'Diagnostic baseline',
        baselineCapturedAt: '2026-09-20T00:00:00.000Z',
        lastWeekCapturedAt: '2026-10-03T00:00:00.000Z',
        axes: [
          { code: 'M1', label: 'Software Development', current: 70, baseline: 55, lastWeek: 65 },
          { code: 'M2', label: 'Data Management', current: 30, baseline: 30, lastWeek: 30 },
          { code: 'M3', label: 'Systems', current: null, baseline: null, lastWeek: null },
          { code: 'M4', label: 'IT Business', current: null, baseline: null, lastWeek: null },
        ],
      });

      const overview = await service.getDashboardOverview('user_1');

      // 455 → Level 3 (400–599); goal Level 4 starts at 600; next level at 600.
      expect(overview.goal).toEqual({
        levelLabel: 'Level 4 — Proficient',
        currentPoints: 455,
        targetPoints: 600,
        pointsToNextLevel: 145,
        scoreChangePoints: null,
        scoreChangeSinceLabel: null,
        weeklyCommitment: null,
      });
      expect(overview.mission).toMatchObject({
        topicId: 'topic_x',
        description: 'Normalization',
        isPriority: true,
      });
      expect(overview.weeklyProgress).toMatchObject({
        questionsPracticed: 12,
        accuracyPercent: 70,
      });
      expect(overview.competencyProfile.modules).toEqual([
        { code: 'M1', label: 'Software Dev', percent: 70, baselinePercent: 55, status: 'best' },
        { code: 'M2', label: 'Data Management', percent: 30, baselinePercent: 30, status: 'focus' },
        {
          code: 'M3',
          label: 'Systems & Security',
          percent: null,
          baselinePercent: null,
          status: 'none',
        },
        { code: 'M4', label: 'IT Business', percent: null, baselinePercent: null, status: 'none' },
      ]);
      expect(overview.competencyProfile.targetPercent).toBe(80);
      expect(progressInsightsService.getStudyProfileRadar).toHaveBeenCalledWith('user_1', 4);
      expect(overview.competencyProfile.focusModuleLabel).toBe('M2 — Data Management');
    });

    it('keeps daysUntilExam null when no exam date is set, even though countdown.days is 0', async () => {
      progressSyncService.getStudyActivitySummary.mockResolvedValue({
        currentStreakDays: 0,
        activeDaysThisWeek: 0,
        completedSessionCount: 0,
        heatmap: [],
        hasData: false,
      });

      const overview = await service.getDashboardOverview('user_1');

      expect(overview.daysUntilExam).toBeNull();
      expect(overview.countdown.days).toBe(0);
    });
  });

  describe('updateExamGoal', () => {
    it('passes a parsed date and goal level through to AuthService', async () => {
      vi.useFakeTimers().setSystemTime(new Date('2026-09-10T12:00:00Z'));

      await service.updateExamGoal('user_1', {
        targetExamDate: '2026-10-10',
        goalCompetencyLevel: 4,
      });

      expect(authService.updateStudentExamGoal).toHaveBeenCalledWith('user_1', {
        targetExamDate: new Date('2026-10-10T00:00:00.000Z'),
        goalCompetencyLevel: 4,
      });

      vi.useRealTimers();
    });

    it('passes targetExamDate: null through explicitly to record "undecided"', async () => {
      await service.updateExamGoal('user_1', { targetExamDate: null });

      expect(authService.updateStudentExamGoal).toHaveBeenCalledWith('user_1', {
        targetExamDate: null,
      });
    });

    it('leaves a field untouched when omitted from the dto', async () => {
      await service.updateExamGoal('user_1', { goalCompetencyLevel: 2 });

      expect(authService.updateStudentExamGoal).toHaveBeenCalledWith('user_1', {
        goalCompetencyLevel: 2,
      });
    });

    it('rejects a date already in the past', async () => {
      vi.useFakeTimers().setSystemTime(new Date('2026-09-10T12:00:00Z'));

      await expect(
        service.updateExamGoal('user_1', { targetExamDate: '2026-09-01' }),
      ).rejects.toThrow(BadRequestException);

      vi.useRealTimers();
    });

    it('rejects a date implausibly far in the future', async () => {
      vi.useFakeTimers().setSystemTime(new Date('2026-09-10T12:00:00Z'));

      await expect(
        service.updateExamGoal('user_1', { targetExamDate: '2099-01-01' }),
      ).rejects.toThrow(BadRequestException);

      vi.useRealTimers();
    });
  });

  describe('getPreAssessment', () => {
    it('returns the saved result when the student already took it', async () => {
      const submittedAt = new Date('2026-11-01T05:00:00Z');
      progressSyncService.getPreAssessmentResult.mockResolvedValue({
        version: 1,
        form: 'A',
        domains: [{ code: 'M1', earned: 15, possible: 25 }],
        totalEarned: 15,
        totalPossible: 100,
        submittedAt,
      });

      expect(await service.getPreAssessment('user_1')).toEqual({
        status: 'completed',
        result: {
          version: 1,
          form: 'A',
          domains: [{ code: 'M1', earned: 15, possible: 25 }],
          totalEarned: 15,
          totalPossible: 100,
          submittedAt: '2026-11-01T05:00:00.000Z',
        },
      });
      expect(preAssessmentService.getStudentView).not.toHaveBeenCalled();
    });

    it("otherwise returns this student's questions", async () => {
      preAssessmentService.getStudentView.mockReturnValue({
        version: 1,
        form: 'A',
        unreviewed: true,
        questions: [],
      });

      expect(await service.getPreAssessment('user_1')).toEqual({
        status: 'not-started',
        version: 1,
        form: 'A',
        unreviewed: true,
        questions: [],
      });
      expect(preAssessmentService.getStudentView).toHaveBeenCalledWith('user_1');
    });
  });

  describe('submitPreAssessment', () => {
    it('grades, stores and returns the result', async () => {
      const graded = {
        version: 1,
        form: 'A',
        responses: [],
        domains: [{ code: 'M1', earned: 0, possible: 25 }],
        totalEarned: 0,
        totalPossible: 100,
      };
      preAssessmentService.grade.mockReturnValue(graded);
      progressSyncService.recordPreAssessmentResult.mockResolvedValue({
        version: 1,
        form: 'A',
        domains: graded.domains,
        totalEarned: 0,
        totalPossible: 100,
        submittedAt: new Date('2026-11-01T05:00:00Z'),
      });
      const request = { version: 1, responses: [{ questionId: 'q', choice: 'idk', timeMs: 10 }] };

      const result = await service.submitPreAssessment('user_1', request);

      expect(preAssessmentService.grade).toHaveBeenCalledWith(1, request.responses);
      expect(progressSyncService.recordPreAssessmentResult).toHaveBeenCalledWith({
        userId: 'user_1',
        ...graded,
      });
      expect(result.submittedAt).toBe('2026-11-01T05:00:00.000Z');
    });
  });

  describe('explainItem', () => {
    const request = {
      itemId: 'item_1',
      itemType: 'multiple-choice' as const,
      question: 'Which HTTP status code means "Not Found"?',
      correctAnswer: '404',
      studentAnswer: '403',
    };

    it('returns the authored explanation without touching the AI cache or Gateway', async () => {
      contentBankService.getAuthoredExplanation.mockResolvedValue(
        'A 404 response means the server could not find the requested resource.',
      );

      await expect(service.explainItem(request)).resolves.toEqual({
        succeeded: true,
        explanation: 'A 404 response means the server could not find the requested resource.',
      });
      expect(contentBankService.getAuthoredExplanation).toHaveBeenCalledWith('item_1');
      expect(contentBankService.getCachedExplanation).not.toHaveBeenCalled();
      expect(aiGatewayService.explainItem).not.toHaveBeenCalled();
      expect(contentBankService.cacheExplanation).not.toHaveBeenCalled();
    });

    it('calls the AI Gateway and caches the result when there is no authored explanation and no cache hit', async () => {
      contentBankService.getCachedExplanation.mockResolvedValue(null);
      const result = { succeeded: true, explanation: '404 means the resource was not found.' };
      aiGatewayService.explainItem.mockResolvedValue(result);

      await expect(service.explainItem(request)).resolves.toEqual(result);
      expect(contentBankService.getCachedExplanation).toHaveBeenCalledWith(
        'item_1',
        'gemini-2.5-flash',
      );
      expect(aiGatewayService.explainItem).toHaveBeenCalledWith(request);
      expect(contentBankService.cacheExplanation).toHaveBeenCalledWith(
        'item_1',
        result.explanation,
        'gemini-2.5-flash',
      );
    });

    it('returns the cached explanation without calling the AI Gateway on a cache hit', async () => {
      contentBankService.getCachedExplanation.mockResolvedValue(
        '404 means the resource was not found.',
      );

      await expect(service.explainItem(request)).resolves.toEqual({
        succeeded: true,
        explanation: '404 means the resource was not found.',
      });
      expect(aiGatewayService.explainItem).not.toHaveBeenCalled();
      expect(contentBankService.cacheExplanation).not.toHaveBeenCalled();
    });

    it('does not cache a failed AI Gateway result', async () => {
      contentBankService.getCachedExplanation.mockResolvedValue(null);
      const result = { succeeded: false, explanation: "We couldn't generate an explanation..." };
      aiGatewayService.explainItem.mockResolvedValue(result);

      await expect(service.explainItem(request)).resolves.toEqual(result);
      expect(contentBankService.cacheExplanation).not.toHaveBeenCalled();
    });
  });
});
