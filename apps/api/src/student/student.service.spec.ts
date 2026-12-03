import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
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
import { SchoolService } from '../school/index.js';
import { SupportService } from '../support/index.js';
import { StudentService } from './student.service.js';

describe('StudentService', () => {
  let service: StudentService;
  let authService: {
    findSafeUserById: ReturnType<typeof vi.fn>;
    updateStudentExamGoal: ReturnType<typeof vi.fn>;
    setFirstSuggestedTopicIfUnset: ReturnType<typeof vi.fn>;
    getModuleStatus: ReturnType<typeof vi.fn>;
    hasPassword: ReturnType<typeof vi.fn>;
  };
  let progressSyncService: {
    getStudyActivitySummary: ReturnType<typeof vi.fn>;
    startSession: ReturnType<typeof vi.fn>;
    completeSession: ReturnType<typeof vi.fn>;
    recordPreAssessmentResult: ReturnType<typeof vi.fn>;
    getPreAssessmentResult: ReturnType<typeof vi.fn>;
    assertPracticeSessionOpen: ReturnType<typeof vi.fn>;
    getPaperPoints: ReturnType<typeof vi.fn>;
    recordPracticeResponse: ReturnType<typeof vi.fn>;
    routeNextItemIds: ReturnType<typeof vi.fn>;
    recordServedItems: ReturnType<typeof vi.fn>;
    getAnswerStatsSince: ReturnType<typeof vi.fn>;
    getRecentSessions: ReturnType<typeof vi.fn>;
    hasCompletedSessionSince: ReturnType<typeof vi.fn>;
    getPracticeSessionSummary: ReturnType<typeof vi.fn>;
    getSessionResponseDetails: ReturnType<typeof vi.fn>;
    getSessionDomainDeltas: ReturnType<typeof vi.fn>;
    getSessionTopicDeltas: ReturnType<typeof vi.fn>;
  };
  let mockExamService: {
    getAggregateEstimatedScore: ReturnType<typeof vi.fn>;
    getBenchmark: ReturnType<typeof vi.fn>;
    getHistory: ReturnType<typeof vi.fn>;
  };
  let progressInsightsService: {
    getKnowledgeMap: ReturnType<typeof vi.fn>;
    getStudyProfileRadar: ReturnType<typeof vi.fn>;
  };
  let contentBankService: {
    getGradableItem: ReturnType<typeof vi.fn>;
    getGradableItems: ReturnType<typeof vi.fn>;
    getStudentItem: ReturnType<typeof vi.fn>;
    getStudentItems: ReturnType<typeof vi.fn>;
  };
  let preAssessmentService: {
    getStudentView: ReturnType<typeof vi.fn>;
    grade: ReturnType<typeof vi.fn>;
  };
  let gradingService: { grade: ReturnType<typeof vi.fn> };
  let roadmapService: { buildStudyPlan: ReturnType<typeof vi.fn> };
  let rateLimiter: { checkAndIncrement: ReturnType<typeof vi.fn>; peek: ReturnType<typeof vi.fn> };
  let appConfig: { isTest: boolean; aiModel: string };
  let executionService: { run: ReturnType<typeof vi.fn> };
  let supportService: { submitProblemReport: ReturnType<typeof vi.fn> };
  let schoolService: { suggest: ReturnType<typeof vi.fn>; getSchoolById: ReturnType<typeof vi.fn> };
  let aiGateway: { isAiAvailable: ReturnType<typeof vi.fn> };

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
      setFirstSuggestedTopicIfUnset: vi.fn().mockResolvedValue(undefined),
      getModuleStatus: vi.fn().mockReturnValue({ module: 'auth', ready: true }),
      hasPassword: vi.fn().mockResolvedValue(true),
    };
    progressSyncService = {
      getStudyActivitySummary: vi.fn(),
      startSession: vi.fn(),
      completeSession: vi.fn(),
      recordPreAssessmentResult: vi.fn(),
      getPreAssessmentResult: vi.fn().mockResolvedValue(null),
      assertPracticeSessionOpen: vi.fn().mockResolvedValue({ config: null }),
      getPaperPoints: vi.fn().mockResolvedValue(null),
      recordPracticeResponse: vi.fn(),
      routeNextItemIds: vi.fn(),
      recordServedItems: vi.fn().mockResolvedValue(undefined),
      getAnswerStatsSince: vi.fn().mockResolvedValue({ answered: 0, graded: 0, correct: 0 }),
      getRecentSessions: vi.fn().mockResolvedValue([]),
      hasCompletedSessionSince: vi.fn().mockResolvedValue(false),
      getPracticeSessionSummary: vi.fn(),
      getSessionResponseDetails: vi.fn().mockResolvedValue([]),
      getSessionDomainDeltas: vi.fn().mockResolvedValue([]),
      getSessionTopicDeltas: vi.fn().mockResolvedValue([]),
    };
    mockExamService = {
      getAggregateEstimatedScore: vi.fn().mockResolvedValue({
        currentPoints: 0,
        scoreChangePoints: null,
        scoreChangeSinceLabel: null,
        roughPracticeProgress: 0,
      }),
      getBenchmark: vi.fn().mockResolvedValue(null),
      getHistory: vi.fn(),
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
      peek: vi.fn().mockResolvedValue({ totalHits: 0, timeToExpire: 0 }),
    };
    appConfig = { isTest: false, aiModel: 'test-model' };
    executionService = { run: vi.fn() };
    supportService = { submitProblemReport: vi.fn() };
    schoolService = {
      suggest: vi.fn().mockResolvedValue([]),
      getSchoolById: vi.fn().mockResolvedValue(null),
    };
    aiGateway = { isAiAvailable: vi.fn().mockResolvedValue(true) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StudentService,
        { provide: AuthService, useValue: authService },
        { provide: ExecutionService, useValue: executionService },
        { provide: ProgressSyncService, useValue: progressSyncService },
        { provide: ContentBankService, useValue: contentBankService },
        { provide: GradingService, useValue: gradingService },
        { provide: PreAssessmentService, useValue: preAssessmentService },
        { provide: RoadmapService, useValue: roadmapService },
        { provide: RedisRateLimiterService, useValue: rateLimiter },
        { provide: AppConfigService, useValue: appConfig },
        { provide: MockExamService, useValue: mockExamService },
        { provide: ProgressInsightsService, useValue: progressInsightsService },
        { provide: SupportService, useValue: supportService },
        { provide: SchoolService, useValue: schoolService },
        { provide: AiGatewayService, useValue: aiGateway },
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
      aiExplanationText: 'A queue removes the oldest element first.',
      context: null,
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
      matchedByIndex: [],
      feedback: null,
    };

    beforeEach(() => {
      contentBankService.getGradableItem.mockResolvedValue(mcqItem);
      gradingService.grade.mockResolvedValue(graded);
      progressSyncService.recordPracticeResponse.mockResolvedValue({
        topicId: 'topic_a',
        topicCode: '1.1.1.1',
        topicName: 'Topic A',
        domainCode: 'M1',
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
      );
      expect(progressSyncService.recordPracticeResponse).toHaveBeenCalledWith(
        expect.objectContaining({
          topicId: 'topic_a',
          isCorrect: true,
          pointsAwarded: 5,
          responsePayload: { type: 'multiple-choice', selectedOptionId: 'B' },
        }),
      );
      expect(result.reveal.correctOptionId).toBe('B');
      expect(result.explanation).toBe(mcqItem.aiExplanationText);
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
        content: {
          type: 'description',
          data: { leniencyLevel: 'standard', modelAnswerText: 'Model answer.' },
        },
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

    it('does not charge the per-account AI brake inside a simulation attempt', async () => {
      contentBankService.getGradableItem.mockResolvedValue({
        ...mcqItem,
        type: 'DESCRIPTIVE',
        content: {
          type: 'description',
          data: { leniencyLevel: 'standard', modelAnswerText: 'Model answer.' },
        },
      });
      progressSyncService.getPaperPoints.mockResolvedValue(30);
      rateLimiter.checkAndIncrement.mockResolvedValue({ isBlocked: true, timeToBlockExpire: 120 });
      gradingService.grade.mockResolvedValue({
        status: 'graded',
        pointsAwarded: 10,
        maxPoints: 30,
        isCorrect: false,
        methods: [],
        rubric: [],
        matchedAnswers: [],
        matchedByIndex: [],
        feedback: null,
      });

      await service.submitPracticeResponse('user_1', 'session_1', 'item_1', {
        type: 'description',
        text: 'Encapsulation hides internal state behind an interface.',
      });

      expect(rateLimiter.checkAndIncrement).not.toHaveBeenCalled();
      expect(gradingService.grade).toHaveBeenCalled();
    });

    it('charges one AI budget use per subquestion, not one per response', async () => {
      contentBankService.getGradableItem.mockResolvedValue({
        ...mcqItem,
        type: 'DESCRIPTIVE',
        content: {
          type: 'description',
          data: {
            modelAnswerText: 'Question 1: first\n\nQuestion 2: second\n\nQuestion 3: third',
            subQuestionCount: 3,
            modelAnswerParts: ['first', 'second', 'third'],
          },
        },
      });

      await service.submitPracticeResponse('user_1', 'session_1', 'item_1', {
        type: 'description',
        text:
          'Question 1:\nA full, well-developed answer for the first part\n\n' +
          'Question 2:\nA full, well-developed answer for the second part\n\n' +
          'Question 3:\nA full, well-developed answer for the third part',
      });

      // GradingService makes one AI call per subquestion (`buildRubricPasses`) — the budget charge
      // mirrors that, 3 uses for a 3-part answer rather than 1.
      expect(rateLimiter.checkAndIncrement).toHaveBeenCalledTimes(3);
    });

    it('charges the AI budget only for the subquestions that clear the floor, not the blank ones', async () => {
      contentBankService.getGradableItem.mockResolvedValue({
        ...mcqItem,
        type: 'DESCRIPTIVE',
        content: {
          type: 'description',
          data: {
            modelAnswerText: 'Question 1: first\n\nQuestion 2: second',
            subQuestionCount: 2,
            modelAnswerParts: ['first', 'second'],
          },
        },
      });

      await service.submitPracticeResponse('user_1', 'session_1', 'item_1', {
        type: 'description',
        text: 'Question 1:\nA full, well-developed answer for the first part\n\nQuestion 2:\n',
      });

      // Part 2 is blank and never reaches `GradingService`'s AI call, so it never spends a
      // budgeted use either — only part 1 charges.
      expect(rateLimiter.checkAndIncrement).toHaveBeenCalledTimes(1);
      expect(gradingService.grade).toHaveBeenCalled();
    });

    it('stops charging further subquestions once the budget blocks mid-answer', async () => {
      contentBankService.getGradableItem.mockResolvedValue({
        ...mcqItem,
        type: 'DESCRIPTIVE',
        content: {
          type: 'description',
          data: {
            modelAnswerText: 'Question 1: first\n\nQuestion 2: second',
            subQuestionCount: 2,
            modelAnswerParts: ['first', 'second'],
          },
        },
      });
      rateLimiter.checkAndIncrement.mockResolvedValue({ isBlocked: true, timeToBlockExpire: 90 });

      await expect(
        service.submitPracticeResponse('user_1', 'session_1', 'item_1', {
          type: 'description',
          text:
            'Question 1:\nA full, well-developed answer for the first part\n\n' +
            'Question 2:\nA full, well-developed answer for the second part',
        }),
      ).rejects.toThrow(/try again/);

      expect(rateLimiter.checkAndIncrement).toHaveBeenCalledTimes(1);
      expect(gradingService.grade).not.toHaveBeenCalled();
    });

    it('never spends the AI budget on a response the deterministic gate would reject', async () => {
      contentBankService.getGradableItem.mockResolvedValue({
        ...mcqItem,
        type: 'DESCRIPTIVE',
        content: {
          type: 'description',
          data: { leniencyLevel: 'standard', modelAnswerText: 'Model answer.' },
        },
      });
      gradingService.grade.mockResolvedValue({
        status: 'graded',
        pointsAwarded: 0,
        maxPoints: 30,
        isCorrect: false,
        methods: ['too-short'],
        rubric: [],
        matchedAnswers: [],
        matchedByIndex: [],
        feedback: 'This response is empty or too short to grade.',
      });

      await service.submitPracticeResponse('user_1', 'session_1', 'item_1', {
        type: 'description',
        text: 'too short',
      });

      expect(rateLimiter.checkAndIncrement).not.toHaveBeenCalled();
      // Still reaches GradingService (the authoritative check, defense in depth) — this test only
      // asserts the budget isn't spent on a response that gate will reject anyway.
      expect(gradingService.grade).toHaveBeenCalled();
    });

    describe('Practical Playground AI budget', () => {
      const diagramItem = {
        ...mcqItem,
        type: 'CRITICAL_THINKING',
        content: {
          type: 'diagram',
          data: { modelDiagramXml: '<mxGraphModel/>', practicalKind: 'UML_CLASS' },
          score: 10,
        },
      };
      const codeItem = {
        ...mcqItem,
        type: 'CRITICAL_THINKING',
        content: { type: 'code', data: { modelCode: 'print(1)' }, score: 10 },
      };
      const realDiagram =
        '<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>' +
        '<mxCell id="2" value="User" vertex="1" parent="1"><mxGeometry as="geometry"/></mxCell>' +
        '</root></mxGraphModel>';
      const emptyCanvas =
        '<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/></root></mxGraphModel>';

      it('charges the AI budget once for a valid diagram answer', async () => {
        contentBankService.getGradableItem.mockResolvedValue(diagramItem);
        await service.submitPracticeResponse('user_1', 'session_1', 'item_1', {
          type: 'diagram',
          xml: realDiagram,
        });
        expect(rateLimiter.checkAndIncrement).toHaveBeenCalledTimes(1);
        expect(gradingService.grade).toHaveBeenCalled();
      });

      it('charges the AI budget once for a valid code answer', async () => {
        contentBankService.getGradableItem.mockResolvedValue(codeItem);
        await service.submitPracticeResponse('user_1', 'session_1', 'item_1', {
          type: 'code',
          code: 'print(1)',
          language: 'python',
        });
        expect(rateLimiter.checkAndIncrement).toHaveBeenCalledTimes(1);
      });

      it('charges nothing for a blank canvas', async () => {
        contentBankService.getGradableItem.mockResolvedValue(diagramItem);
        await service.submitPracticeResponse('user_1', 'session_1', 'item_1', {
          type: 'diagram',
          xml: emptyCanvas,
        });
        expect(rateLimiter.checkAndIncrement).not.toHaveBeenCalled();
      });

      it('charges nothing for comment-only code', async () => {
        contentBankService.getGradableItem.mockResolvedValue(codeItem);
        await service.submitPracticeResponse('user_1', 'session_1', 'item_1', {
          type: 'code',
          code: '# TODO\n// later',
          language: 'python',
        });
        expect(rateLimiter.checkAndIncrement).not.toHaveBeenCalled();
      });

      it('stops a valid diagram answer when the budget is exhausted', async () => {
        contentBankService.getGradableItem.mockResolvedValue(diagramItem);
        rateLimiter.checkAndIncrement.mockResolvedValue({ isBlocked: true, timeToBlockExpire: 60 });
        await expect(
          service.submitPracticeResponse('user_1', 'session_1', 'item_1', {
            type: 'diagram',
            xml: realDiagram,
          }),
        ).rejects.toThrow(/try again/);
        expect(gradingService.grade).not.toHaveBeenCalled();
      });
    });

    it('records a Description response and reveals its stored model answer text', async () => {
      contentBankService.getGradableItem.mockResolvedValue({
        ...mcqItem,
        type: 'DESCRIPTIVE',
        content: {
          type: 'description',
          data: { leniencyLevel: 'standard', modelAnswerText: 'Covers X, Y and Z.' },
        },
      });
      progressSyncService.recordPracticeResponse.mockResolvedValue(null);

      const result = await service.submitPracticeResponse('user_1', 'session_1', 'item_1', {
        type: 'description',
        text: 'Encapsulation hides internal state behind an interface.',
      });

      expect(progressSyncService.recordPracticeResponse).toHaveBeenCalledWith(
        expect.objectContaining({ topicId: 'topic_a' }),
      );
      expect(result.mastery).toBeNull();
      expect(result.reveal.modelAnswer).toBe('Covers X, Y and Z.');
      expect(result.explanation).toBe(mcqItem.aiExplanationText);
    });
  });

  describe('getAiGradingBudget', () => {
    it('reports the full budget when nothing has been charged yet', async () => {
      rateLimiter.peek.mockResolvedValue({ totalHits: 0, timeToExpire: 0 });

      const result = await service.getAiGradingBudget('user_1');

      expect(rateLimiter.peek).toHaveBeenCalledWith('ai-grading', 'user_1');
      expect(result).toEqual({
        remaining: 30,
        limit: 30,
        percentRemaining: 100,
        resetsInSeconds: 0,
        available: true,
      });
    });

    it('reflects hits already charged this window, with a live reset countdown', async () => {
      rateLimiter.peek.mockResolvedValue({ totalHits: 12, timeToExpire: 180 });

      const result = await service.getAiGradingBudget('user_1');

      expect(result).toEqual({
        remaining: 18,
        limit: 30,
        percentRemaining: 60,
        resetsInSeconds: 180,
        available: true,
      });
    });

    it('never reports negative remaining once hits exceed the limit', async () => {
      rateLimiter.peek.mockResolvedValue({ totalHits: 45, timeToExpire: 60 });

      const result = await service.getAiGradingBudget('user_1');

      expect(result.remaining).toBe(0);
      expect(result.percentRemaining).toBe(0);
    });

    it('reports unavailable when the AI Gateway is quota-exhausted, regardless of remaining budget', async () => {
      rateLimiter.peek.mockResolvedValue({ totalHits: 0, timeToExpire: 0 });
      aiGateway.isAiAvailable.mockResolvedValue(false);

      const result = await service.getAiGradingBudget('user_1');

      expect(result.available).toBe(false);
      expect(result.remaining).toBe(30);
    });

    it('never hits Redis and reads as full budget in test mode', async () => {
      appConfig.isTest = true;

      const result = await service.getAiGradingBudget('user_1');

      expect(rateLimiter.peek).not.toHaveBeenCalled();
      expect(result).toEqual({
        remaining: 30,
        limit: 30,
        percentRemaining: 100,
        resetsInSeconds: 0,
        available: true,
      });
    });
  });

  describe('revealPracticeItem', () => {
    it('records a peek as a 0-point miss that counts toward mastery, then reveals the key', async () => {
      contentBankService.getGradableItem.mockResolvedValue({
        id: 'item_1',
        topicId: 'topic_a',
        type: 'MULTIPLE_CHOICE',
        question: 'Q',
        aiExplanationText: 'Because.',
        context: null,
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
      );
      expect(progressSyncService.recordPracticeResponse).toHaveBeenCalledWith(
        expect.objectContaining({ isCorrect: false, pointsAwarded: 0 }),
      );
      expect(result.grading).toMatchObject({ methods: ['revealed'], pointsAwarded: 0 });
      expect(result.reveal.correctOptionId).toBe('A');
    });
  });

  describe('Simulation Exam paper points', () => {
    const simConfig = { simulationExamId: 'exam_1' };
    const mcqItem = {
      id: 'item_1',
      topicId: 'topic_a',
      type: 'MULTIPLE_CHOICE',
      question: 'Placeholder question?',
      aiExplanationText: 'Because.',
      context: null,
      content: {
        type: 'multiple-choice',
        data: {
          options: [
            { id: 'A', text: 'x' },
            { id: 'B', text: 'y' },
          ],
          answer: 'B',
        },
      },
    };

    beforeEach(() => {
      contentBankService.getGradableItem.mockResolvedValue(mcqItem);
      progressSyncService.assertPracticeSessionOpen.mockResolvedValue({ config: simConfig });
      progressSyncService.getPaperPoints.mockResolvedValue(20);
      progressSyncService.recordPracticeResponse.mockResolvedValue(null);
    });

    it('grades against the paper points and stores that maximum', async () => {
      gradingService.grade.mockResolvedValue({
        status: 'graded',
        pointsAwarded: 20,
        maxPoints: 20,
        isCorrect: true,
        methods: ['exact-match'],
        rubric: [],
        matchedAnswers: [],
        matchedByIndex: [],
        feedback: null,
      });

      await service.submitPracticeResponse('user_1', 'session_1', 'item_1', {
        type: 'multiple-choice',
        selectedOptionId: 'B',
      });

      expect(progressSyncService.getPaperPoints).toHaveBeenCalledWith(simConfig, 'item_1');
      expect(gradingService.grade).toHaveBeenCalledWith(
        mcqItem,
        { type: 'multiple-choice', selectedOptionId: 'B' },
        { maxPoints: 20 },
      );
      expect(progressSyncService.recordPracticeResponse).toHaveBeenCalledWith(
        expect.objectContaining({ pointsAwarded: 20, maxPoints: 20 }),
      );
    });

    it('does not pass an override for an ordinary session', async () => {
      progressSyncService.assertPracticeSessionOpen.mockResolvedValue({ config: null });
      progressSyncService.getPaperPoints.mockResolvedValue(null);
      gradingService.grade.mockResolvedValue({ pointsAwarded: 5, maxPoints: 5, isCorrect: true });

      await service.submitPracticeResponse('user_1', 'session_1', 'item_1', {
        type: 'multiple-choice',
        selectedOptionId: 'B',
      });

      expect(gradingService.grade).toHaveBeenCalledWith(mcqItem, {
        type: 'multiple-choice',
        selectedOptionId: 'B',
      });
    });

    it('refuses to grade or record a paper question in a non-simulation session', async () => {
      progressSyncService.assertPracticeSessionOpen.mockResolvedValue({ config: null });
      progressSyncService.getPaperPoints.mockRejectedValue(new BadRequestException('paper only'));

      await expect(
        service.submitPracticeResponse('user_1', 'session_1', 'item_1', {
          type: 'multiple-choice',
          selectedOptionId: 'B',
        }),
      ).rejects.toThrow('paper only');
      expect(gradingService.grade).not.toHaveBeenCalled();
      expect(progressSyncService.recordPracticeResponse).not.toHaveBeenCalled();
    });

    it('refuses to reveal or record a paper question in a non-simulation session', async () => {
      progressSyncService.assertPracticeSessionOpen.mockResolvedValue({ config: null });
      progressSyncService.getPaperPoints.mockRejectedValue(new BadRequestException('paper only'));

      await expect(service.revealPracticeItem('user_1', 'session_1', 'item_1')).rejects.toThrow(
        'paper only',
      );
      expect(progressSyncService.recordPracticeResponse).not.toHaveBeenCalled();
    });

    it('records a reveal-as-miss out of the paper points', async () => {
      progressSyncService.getPaperPoints.mockResolvedValue(50);

      const result = await service.revealPracticeItem('user_1', 'session_1', 'item_1');

      expect(result.grading).toMatchObject({ pointsAwarded: 0, maxPoints: 50 });
      expect(progressSyncService.recordPracticeResponse).toHaveBeenCalledWith(
        expect.objectContaining({ pointsAwarded: 0, maxPoints: 50, isCorrect: false }),
      );
    });

    it('serves each routed item at its paper points', async () => {
      progressSyncService.routeNextItemIds.mockResolvedValue({
        itemIds: ['i1', 'i2'],
        exhausted: false,
        paperPoints: { i1: 20, i2: 80 },
      });
      contentBankService.getStudentItems.mockResolvedValue([
        { id: 'i1', maxPoints: 5, content: { type: 'multiple-choice', options: [] } },
        {
          id: 'i2',
          maxPoints: 40,
          content: { type: 'critical-thinking', totalScore: 40, parts: [] },
        },
      ]);

      const result = await service.getNextPracticeItems('user_1', 'session_1', 2, []);

      expect(result.items[0]).toMatchObject({ id: 'i1', maxPoints: 20 });
      expect(result.items[1]).toMatchObject({
        id: 'i2',
        maxPoints: 80,
        content: { totalScore: 80 },
      });
    });

    it('leaves ordinary items untouched', async () => {
      progressSyncService.routeNextItemIds.mockResolvedValue({ itemIds: ['i1'], exhausted: false });
      const item = { id: 'i1', maxPoints: 5, content: { type: 'multiple-choice', options: [] } };
      contentBankService.getStudentItems.mockResolvedValue([item]);

      const result = await service.getNextPracticeItems('user_1', 'session_1', 1, []);

      expect(result.items).toEqual([item]);
    });

    it('serializes the session start time and passes the paper total through', async () => {
      progressSyncService.getPracticeSessionSummary.mockResolvedValue({
        id: 'session_1',
        mode: 'TARGETED',
        status: 'IN_PROGRESS',
        sessionNumber: 1,
        practicalOnly: false,
        answeredItemIds: [],
        startedAt: new Date('2026-11-25T01:00:00Z'),
        simulationExamId: 'exam_1',
        paperTotalPoints: 100,
      });

      const summary = await service.getPracticeSession('user_1', 'session_1');

      expect(summary).toMatchObject({
        startedAt: '2026-11-25T01:00:00.000Z',
        paperTotalPoints: 100,
      });
    });
  });

  describe('Simulation Exam feedback timing (server-enforced)', () => {
    const mcqItem = {
      id: 'item_1',
      topicId: 'topic_a',
      type: 'MULTIPLE_CHOICE',
      question: 'Placeholder question?',
      aiExplanationText: 'Placeholder explanation.',
      context: null,
      content: {
        type: 'multiple-choice',
        data: {
          options: [
            { id: 'A', text: 'x' },
            { id: 'B', text: 'y' },
          ],
          answer: 'B',
        },
      },
    };
    const graded = {
      status: 'graded',
      pointsAwarded: 20,
      maxPoints: 20,
      isCorrect: true,
      methods: ['exact-match'],
      rubric: [],
      matchedAnswers: [],
      matchedByIndex: [],
      feedback: 'Placeholder feedback.',
    };
    const answer = { type: 'multiple-choice', selectedOptionId: 'B' };
    const endConfig = { simulationExamId: 'exam_1', check: 'end', timeLimitMin: 120 };
    const eachConfig = { simulationExamId: 'exam_1', check: 'each', timeLimitMin: 120 };
    const estimate = {
      topicId: 'topic_a',
      topicCode: '1.1.1.1',
      topicName: 'Topic A',
      domainCode: 'M1',
      estimate: 0.64,
      observationCount: 3,
    };

    beforeEach(() => {
      contentBankService.getGradableItem.mockResolvedValue(mcqItem);
      gradingService.grade.mockResolvedValue(graded);
      progressSyncService.getPaperPoints.mockResolvedValue(null);
      progressSyncService.recordPracticeResponse.mockResolvedValue(estimate);
    });

    describe('check "end" while in progress', () => {
      beforeEach(() => {
        progressSyncService.assertPracticeSessionOpen.mockResolvedValue({ config: endConfig });
        progressSyncService.getPaperPoints.mockResolvedValue(20);
        progressSyncService.recordPracticeResponse.mockResolvedValue(null);
      });

      it('saves and grades the answer but returns only an acknowledgement', async () => {
        const result = await service.submitPracticeResponse(
          'user_1',
          'session_1',
          'item_1',
          answer,
        );

        expect(progressSyncService.recordPracticeResponse).toHaveBeenCalledWith(
          expect.objectContaining({ isCorrect: true, pointsAwarded: 20, maxPoints: 20 }),
        );
        expect(Object.keys(result).sort()).toEqual(['feedbackWithheld', 'saved']);
        expect(result).toEqual({ saved: true, feedbackWithheld: true });
        const wire = JSON.stringify(result);
        for (const leak of ['reveal', 'explanation', 'isCorrect', 'pointsAwarded', 'feedback"']) {
          expect(wire).not.toContain(leak);
        }
        expect(wire).not.toContain('Placeholder explanation');
        expect(wire).not.toContain('Placeholder feedback');
      });

      it('returns only an acknowledgement for a reveal, and still records the miss', async () => {
        const result = await service.revealPracticeItem('user_1', 'session_1', 'item_1');

        expect(progressSyncService.recordPracticeResponse).toHaveBeenCalledWith(
          expect.objectContaining({ isCorrect: false, pointsAwarded: 0, maxPoints: 20 }),
        );
        expect(Object.keys(result).sort()).toEqual(['feedbackWithheld', 'saved']);
      });
    });

    it('check "each" still returns the full feedback', async () => {
      progressSyncService.assertPracticeSessionOpen.mockResolvedValue({ config: eachConfig });
      progressSyncService.getPaperPoints.mockResolvedValue(20);

      const result = await service.submitPracticeResponse('user_1', 'session_1', 'item_1', answer);
      const revealed = await service.revealPracticeItem('user_1', 'session_1', 'item_1');

      expect(result).toMatchObject({ grading: graded, explanation: 'Placeholder explanation.' });
      expect(result).toHaveProperty('reveal.correctOptionId', 'B');
      expect(revealed).toHaveProperty('reveal.correctOptionId', 'B');
    });

    type PinnedConfig = { subtopicIds?: string[]; practicalOnly?: boolean; check?: 'end' } | null;
    describe.each<[string, PinnedConfig]>([
      ['Zen', null],
      ['Targeted (even with check "end")', { subtopicIds: ['t'], check: 'end' }],
      ['Playground', { practicalOnly: true, check: 'end' }],
    ])('%s is unchanged', (_label, config) => {
      beforeEach(() => {
        progressSyncService.assertPracticeSessionOpen.mockResolvedValue({ config });
      });

      it('answer and reveal return the full feedback', async () => {
        const result = await service.submitPracticeResponse(
          'user_1',
          'session_1',
          'item_1',
          answer,
        );
        const revealed = await service.revealPracticeItem('user_1', 'session_1', 'item_1');

        for (const r of [result, revealed]) {
          expect(Object.keys(r).sort()).toEqual(['explanation', 'grading', 'mastery', 'reveal']);
        }
      });

      it('results are readable while in progress', async () => {
        progressSyncService.getPracticeSessionSummary.mockResolvedValue({
          id: 'session_1',
          mode: config ? 'TARGETED' : 'ZEN',
          status: 'IN_PROGRESS',
          sessionNumber: 1,
          practicalOnly: config?.practicalOnly === true,
          answeredItemIds: [],
          startedAt: new Date(),
          ...(config?.check ? { check: config.check } : {}),
        });

        await expect(service.getSessionResults('user_1', 'session_1')).resolves.toBeDefined();
      });
    });

    describe('results and review reads', () => {
      const simSummary = (status: string, check: 'each' | 'end') => ({
        id: 'session_1',
        mode: 'TARGETED',
        status,
        sessionNumber: 1,
        practicalOnly: false,
        answeredItemIds: ['item_1'],
        startedAt: new Date(),
        check,
        simulationExamId: 'exam_1',
        paperTotalPoints: 100,
      });

      it('refuses results and the per-question review with 403 while a check "end" attempt runs', async () => {
        progressSyncService.getPracticeSessionSummary.mockResolvedValue(
          simSummary('IN_PROGRESS', 'end'),
        );

        await expect(service.getSessionResults('user_1', 'session_1')).rejects.toBeInstanceOf(
          ForbiddenException,
        );
        await expect(service.getSessionResultItemDetail('user_1', 'session_1', 1)).rejects.toThrow(
          'Results are available after you submit this exam',
        );
        expect(progressSyncService.getSessionResponseDetails).not.toHaveBeenCalled();
      });

      it('allows results once the attempt is completed', async () => {
        progressSyncService.getPracticeSessionSummary.mockResolvedValue(
          simSummary('SUBMITTED', 'end'),
        );

        await expect(service.getSessionResults('user_1', 'session_1')).resolves.toBeDefined();
      });

      it('allows results mid-attempt for check "each"', async () => {
        progressSyncService.getPracticeSessionSummary.mockResolvedValue(
          simSummary('IN_PROGRESS', 'each'),
        );

        await expect(service.getSessionResults('user_1', 'session_1')).resolves.toBeDefined();
      });
    });
  });

  describe('Simulation Exam resume', () => {
    const studentItem = (id: string): Record<string, unknown> => ({
      id,
      topicId: 'topic_a',
      topicName: 'Topic A',
      domainCode: 'M1',
      domainName: 'Software Development',
      maxPoints: 5,
      content: { type: 'multiple-choice', options: ['x', 'y'], totalScore: 5 },
    });
    const payload = { type: 'multiple-choice', selectedOptionId: 'y' };
    const detail = {
      questionId: 'item_1',
      answered: true,
      isCorrect: true,
      pointsAwarded: 20,
      maxPoints: 20,
      responsePayload: payload,
      type: 'MULTIPLE_CHOICE',
      criticalThinkingScore: null,
      question: 'Placeholder question?',
      aiExplanationText: 'Placeholder explanation SECRET.',
      mcqOption: { options: ['x', 'y'], correctAnswer: ['y'] },
      modelAnswer: null,
      domainCode: 'M1',
      domainName: 'Software Development',
      topicId: 'topic_a',
      topicName: 'Topic A',
    };
    const base = (check: 'each' | 'end'): Record<string, unknown> => ({
      check,
      paperOrder: ['item_1', 'item_2'],
      paperPoints: new Map([
        ['item_1', 20],
        ['item_2', 50],
      ]),
      paperSlots: [
        { questionId: 'item_1', displayNumber: 1, partNumber: null },
        { questionId: 'item_2', displayNumber: 2, partNumber: 1 },
      ],
      answers: [{ questionId: 'item_1', responsePayload: payload }],
    });

    const simulationSync = (): Record<
      'getSimulationResumeBase' | 'getOpenSimulationSession' | 'abandonSimulationSession',
      ReturnType<typeof vi.fn>
    > => progressSyncService as unknown as ReturnType<typeof simulationSync>;

    beforeEach(() => {
      Object.assign(progressSyncService, {
        getSimulationResumeBase: vi.fn(),
        getOpenSimulationSession: vi.fn(),
        abandonSimulationSession: vi.fn().mockResolvedValue(undefined),
      });
      contentBankService.getStudentItems.mockResolvedValue([studentItem('item_1')]);
    });

    it('check "end": returns only the own answer and the paper order, never key or score', async () => {
      simulationSync().getSimulationResumeBase.mockResolvedValue(base('end'));

      const state = await service.getSimulationResumeState('user_1', 'session_1');

      expect(Object.keys(state).sort()).toEqual(['answers', 'check', 'paperOrder', 'paperSlots']);
      expect(state.paperOrder).toEqual(['item_1', 'item_2']);
      expect(state.paperSlots).toEqual([
        { questionId: 'item_1', displayNumber: 1, partNumber: null },
        { questionId: 'item_2', displayNumber: 2, partNumber: 1 },
      ]);
      expect(state.answers).toHaveLength(1);
      expect(Object.keys(state.answers[0]!).sort()).toEqual(['item', 'result', 'submittedAnswer']);
      expect(state.answers[0]).toMatchObject({ submittedAnswer: payload, result: null });
      expect(state.answers[0]!.item).toMatchObject({
        id: 'item_1',
        maxPoints: 20,
        displayNumber: 1,
        partNumber: null,
      });
      const wire = JSON.stringify(state);
      for (const leak of [
        'SECRET',
        'explanation',
        'correctOptionId',
        'pointsAwarded',
        'isCorrect',
      ]) {
        expect(wire).not.toContain(leak);
      }
      // The gated review reads are never touched for a withheld attempt.
      expect(progressSyncService.getSessionResponseDetails).not.toHaveBeenCalled();
    });

    it('check "each": adds the feedback the student already saw', async () => {
      simulationSync().getSimulationResumeBase.mockResolvedValue(base('each'));
      progressSyncService.getSessionResponseDetails.mockResolvedValue([
        detail,
        { ...detail, questionId: 'item_2', answered: false, responsePayload: null },
      ]);

      const state = await service.getSimulationResumeState('user_1', 'session_1');

      expect(state.answers).toHaveLength(1);
      expect(state.answers[0]?.result?.grading).toMatchObject({
        pointsAwarded: 20,
        maxPoints: 20,
        isCorrect: true,
      });
      expect(state.answers[0]?.result?.explanation).toContain('SECRET');
      expect(state.answers[0]?.submittedAnswer).toEqual(payload);
    });

    it('getOpenSimulationSession wraps the attempt with an ISO start, or null', async () => {
      const startedAt = new Date('2026-09-08T10:00:00Z');
      simulationSync().getOpenSimulationSession.mockResolvedValueOnce({
        id: 'session_1',
        simulationExamId: 'exam_1',
        startedAt,
        timeLimitMin: 60,
        check: 'end',
        answeredCount: 1,
        totalCount: 3,
        answeredNumberCount: 1,
        partialNumberCount: 0,
        numberedQuestionCount: 2,
      });
      await expect(service.getOpenSimulationSession('user_1')).resolves.toEqual({
        session: {
          id: 'session_1',
          simulationExamId: 'exam_1',
          startedAt: startedAt.toISOString(),
          timeLimitMin: 60,
          check: 'end',
          answeredCount: 1,
          totalCount: 3,
          answeredNumberCount: 1,
          partialNumberCount: 0,
          numberedQuestionCount: 2,
        },
      });
      simulationSync().getOpenSimulationSession.mockResolvedValueOnce(null);
      await expect(service.getOpenSimulationSession('user_1')).resolves.toEqual({ session: null });
    });

    it('abandonSimulationSession delegates with the owner id', async () => {
      await service.abandonSimulationSession('user_1', 'session_1');
      expect(simulationSync().abandonSimulationSession).toHaveBeenCalledWith('user_1', 'session_1');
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

  describe('getNextPracticeItems (simulation paper)', () => {
    it('stamps each served item with its paper points and original question number', async () => {
      authService.findSafeUserById.mockResolvedValue({ id: 'user_1', goalCompetencyLevel: 5 });
      progressSyncService.routeNextItemIds.mockResolvedValue({
        itemIds: ['i1', 'i2'],
        exhausted: false,
        paperPoints: { i1: 20, i2: 50 },
        paperSlots: {
          i1: { displayNumber: 2, partNumber: 1 },
          i2: { displayNumber: 2, partNumber: 2 },
        },
      });
      contentBankService.getStudentItems.mockResolvedValue([
        { id: 'i1', maxPoints: 5, content: { type: 'multiple-choice', options: [] } },
        { id: 'i2', maxPoints: 5, content: { type: 'multiple-choice', options: [] } },
      ]);

      const result = await service.getNextPracticeItems('user_1', 'session_1', 2, []);

      expect(result.items).toMatchObject([
        { id: 'i1', maxPoints: 20, displayNumber: 2, partNumber: 1 },
        { id: 'i2', maxPoints: 50, displayNumber: 2, partNumber: 2 },
      ]);
    });
  });

  describe('startPracticeSession', () => {
    it('never starts a Mock Exam through the generic route (weekly limit bypass)', async () => {
      await expect(service.startPracticeSession('user_1', 'MOCK_EXAM' as never)).rejects.toThrow(
        BadRequestException,
      );
      expect(progressSyncService.startSession).not.toHaveBeenCalled();
    });
  });

  describe('suggestSchools', () => {
    it('delegates to SchoolService', async () => {
      const suggestions = [{ id: 'school_1', name: 'Cebu Institute of Technology' }];
      schoolService.suggest.mockResolvedValue(suggestions);

      const result = await service.suggestSchools('cebu');

      expect(schoolService.suggest).toHaveBeenCalledWith('cebu');
      expect(result).toBe(suggestions);
    });
  });

  describe('submitProblemReport', () => {
    it('delegates to SupportService', async () => {
      const payload = { type: 'bug' as const, page: 'Dashboard', description: 'Button is broken' };

      await service.submitProblemReport('user_1', payload);

      expect(supportService.submitProblemReport).toHaveBeenCalledWith('user_1', payload);
    });
  });

  describe('getPracticeAreaOverview', () => {
    it('lists recent sessions per mode and recommends Zen until it’s done this week', async () => {
      progressSyncService.getRecentSessions.mockResolvedValue([
        {
          id: 'mock_1',
          mode: 'MOCK_EXAM',
          completedAt: new Date('2026-10-09T03:00:00Z'),
          sessionNumber: 1,
          targetedTopicNames: [],
          projectedScore: 455,
          answered: 60,
          graded: 60,
          correct: 30,
          points: null,
        },
        {
          id: 'targeted_1',
          mode: 'TARGETED',
          completedAt: new Date('2026-10-08T03:00:00Z'),
          sessionNumber: null,
          targetedTopicNames: [],
          projectedScore: null,
          answered: 8,
          graded: 8,
          correct: 6,
          points: null,
        },
        {
          id: 'zen_1',
          mode: 'ZEN',
          completedAt: new Date('2026-10-07T03:00:00Z'),
          sessionNumber: 4,
          targetedTopicNames: [],
          projectedScore: null,
          answered: 2,
          graded: 2,
          correct: 1,
          points: { earned: 8, possible: 10 },
        },
      ]);

      const overview = await service.getPracticeAreaOverview('user_1');

      expect(overview.isZenModeRecommended).toBe(true);
      expect(overview.recentSessions).toEqual([
        {
          id: 'mock_1',
          label: 'Mock Exam #1',
          mode: 'Mock Exam',
          scoreLabel: '455 / 1000',
          dateLabel: 'Oct 9',
          timeLabel: '11:00 AM',
          questionCount: 60,
          accuracyPercent: 46,
          href: '/practice/mock-exam/mock_1/result',
        },
        {
          id: 'targeted_1',
          label: 'Targeted practice',
          mode: 'Practice',
          scoreLabel: '75%',
          dateLabel: 'Oct 8',
          timeLabel: '11:00 AM',
          questionCount: 8,
          accuracyPercent: 75,
          href: '/sessions/targeted_1/results',
        },
        {
          id: 'zen_1',
          label: 'Zen Session #4',
          mode: 'Zen Mode',
          scoreLabel: '8 / 10 pts',
          dateLabel: 'Oct 7',
          timeLabel: '11:00 AM',
          questionCount: 2,
          accuracyPercent: 50,
          href: '/sessions/zen_1/results',
        },
      ]);
    });
  });

  describe('getPracticeAreaOverview (Practical Playground)', () => {
    it("toRecentSession labels a practicalOnly TARGETED session 'Practical Playground'", async () => {
      progressSyncService.getRecentSessions.mockResolvedValue([
        {
          id: 'pp_1',
          mode: 'TARGETED',
          completedAt: new Date('2026-10-08T03:00:00Z'),
          sessionNumber: 3,
          practicalOnly: true,
          targetedTopicNames: [],
          projectedScore: null,
          answered: 4,
          graded: 4,
          correct: 3,
          points: null,
        },
      ]);

      const overview = await service.getPracticeAreaOverview('user_1');

      expect(overview.recentSessions[0]).toMatchObject({
        id: 'pp_1',
        label: 'Practical Playground #3',
        mode: 'Practical Playground',
        scoreLabel: '75%',
        accuracyPercent: 75,
        href: '/sessions/pp_1/results',
      });
    });
  });

  describe('getPracticeAreaOverview (TOPCIT Simulation Exam)', () => {
    const simulationRow = {
      id: 'sim_1',
      mode: 'TARGETED',
      completedAt: new Date('2026-10-08T03:00:00Z'),
      sessionNumber: 2,
      simulation: true,
      paperTotalPoints: 510,
      practicalOnly: false,
      targetedTopicNames: [],
      projectedScore: null,
      answered: 2,
      answeredNumberCount: 1,
      graded: 1,
      correct: 1,
      points: { earned: 12, possible: 12 },
    };

    it('counts the row by answered numbers, not answered parts', async () => {
      progressSyncService.getRecentSessions.mockResolvedValue([simulationRow]);
      const overview = await service.getPracticeAreaOverview('user_1');
      expect(overview.recentSessions[0]?.questionCount).toBe(1);
    });

    it('labels the row and scores it in raw points out of the paper total', async () => {
      progressSyncService.getRecentSessions.mockResolvedValue([simulationRow]);

      const overview = await service.getPracticeAreaOverview('user_1');

      expect(overview.recentSessions[0]).toMatchObject({
        id: 'sim_1',
        label: 'TOPCIT Simulation Exam #2',
        mode: 'TOPCIT Simulation Exam',
        scoreLabel: '12 / 510 pts',
        accuracyPercent: 2,
        href: '/sessions/sim_1/results',
      });
      expect(JSON.stringify(overview.recentSessions[0])).not.toMatch(/level|readiness/i);
    });
  });

  describe('getStudyPlanOverview', () => {
    it("hands the roadmap the student's goal level", async () => {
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
        studyDaysUntilExam: null,
        examHasPassed: false,
      });
    });

    it('paces the roadmap off actual remaining study days, not raw calendar days', async () => {
      vi.useFakeTimers().setSystemTime(new Date('2026-10-07T16:00:00Z')); // 2026-10-08 00:00 Manila
      authService.findSafeUserById.mockResolvedValue({
        id: 'user_1',
        targetExamDate: new Date('2026-10-17T00:00:00Z'), // a Saturday
        goalCompetencyLevel: 4,
        studyDays: [true, true, true, true, true, false, false], // weekdays only
        sessionLengthMinutes: 30,
        createdAt: new Date('2026-09-01T00:00:00Z'),
      });
      roadmapService.buildStudyPlan.mockResolvedValue({ topics: [] });

      await service.getStudyPlanOverview('user_1');

      // Weekdays between 2026-10-08 (inclusive) and 2026-10-16 (inclusive) — the exam date itself,
      // 2026-10-17, is excluded: Thu 8, Fri 9, Mon 12, Tue 13, Wed 14, Thu 15, Fri 16 = 7 days.
      expect(roadmapService.buildStudyPlan).toHaveBeenCalledWith(
        'user_1',
        expect.objectContaining({ studyDaysUntilExam: 7 }),
      );

      vi.useRealTimers();
    });
  });

  describe('getMockExamHistory', () => {
    const emptyHistory = {
      history: [],
      latest: null,
      biggestGainTopic: null,
      bySectionChange: {},
    };

    it('returns the Mock Exam history as-is, including its real biggest-gain topic', async () => {
      const withGain = { ...emptyHistory, biggestGainTopic: { topicId: 'topic_gain' } };
      mockExamService.getHistory.mockResolvedValue(withGain);

      const result = await service.getMockExamHistory('user_1');

      expect(result).toBe(withGain);
      expect(roadmapService.buildStudyPlan).not.toHaveBeenCalled();
    });

    it('returns a null biggestGainTopic unchanged when no mastery improved, regardless of diagnostic status', async () => {
      mockExamService.getHistory.mockResolvedValue(emptyHistory);
      progressSyncService.getPreAssessmentResult.mockResolvedValue(null);

      const result = await service.getMockExamHistory('user_1');

      expect(result.biggestGainTopic).toBeNull();
      expect(authService.setFirstSuggestedTopicIfUnset).not.toHaveBeenCalled();
      expect(roadmapService.buildStudyPlan).not.toHaveBeenCalled();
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
        schoolId: 'school_1',
        region: 'VII',
        role: 'STUDENT',
        targetExamDate: null,
        goalCompetencyLevel: null,
        createdAt: new Date('2026-09-01T00:00:00Z'),
        updatedAt: new Date('2026-09-01T00:00:00Z'),
      });
      schoolService.getSchoolById.mockResolvedValue({
        id: 'school_1',
        name: 'Cebu Institute of Technology',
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
      // program genuinely has no backend field at all; university is resolved from `User.schoolId`.
      expect(overview.program).toBeNull();
      expect(schoolService.getSchoolById).toHaveBeenCalledWith('school_1');
      expect(overview.university).toBe('Cebu Institute of Technology');
      expect(overview.region).toBe('VII');
      expect(overview.stats).toEqual({
        studyStreakDays: 3,
        sessionCount: 5,
        memberSinceLabel: 'Sep 2026',
      });
    });

    it('reports hasPassword false for a Google-only account so Privacy offers "Set a password"', async () => {
      authService.hasPassword.mockResolvedValue(false);
      progressSyncService.getStudyActivitySummary.mockResolvedValue({
        currentStreakDays: 0,
        activeDaysThisWeek: 0,
        completedSessionCount: 0,
        heatmap: [],
        hasData: false,
      });

      const overview = await service.getProfileOverview('user_1');

      expect(authService.hasPassword).toHaveBeenCalledWith('user_1');
      expect(overview.hasPassword).toBe(false);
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
        studyDays: [true, true, true, true, true, true, true],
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
      mockExamService.getAggregateEstimatedScore.mockResolvedValue({
        currentPoints: 455,
        scoreChangePoints: null,
        scoreChangeSinceLabel: null,
        roughPracticeProgress: 300,
      });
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
        masteryProgress: { percent: 34, targetPercent: 80 },
        roughPracticeProgress: 300,
      });
      expect(overview.missions[0]).toMatchObject({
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

    it("captures the roadmap's #1 priority as the frozen Up Next topic the first time it loads", async () => {
      authService.findSafeUserById.mockResolvedValue({
        id: 'user_1',
        targetExamDate: null,
        goalCompetencyLevel: null,
        createdAt: new Date('2026-09-01T00:00:00Z'),
        firstSuggestedTopicId: null,
      });
      progressSyncService.getStudyActivitySummary.mockResolvedValue({
        currentStreakDays: 0,
        activeDaysThisWeek: 0,
        completedSessionCount: 0,
        heatmap: [],
        hasData: false,
      });
      roadmapService.buildStudyPlan.mockResolvedValue({
        priority: {
          topicId: 'topic_x',
          topicName: 'Normalization',
          moduleLabel: 'M2 · Data Management',
          competencyPercent: 30,
          reasonText: 'Because M2 is your weakest area right now.',
          recommendedTopicCount: 3,
          estimatedMinutes: 60,
        },
        moduleSummaries: [],
        topics: [
          {
            id: 'topic_x',
            name: 'Normalization',
            moduleCode: 'M2',
            status: 'priority',
            competencyPercent: 30,
          },
        ],
        totalQuestions: 0,
        totalPoints: 0,
        todayQueue: [],
        weekdayLessonCount: 0,
        weeklyFocus: [],
      });

      const overview = await service.getDashboardOverview('user_1');

      expect(authService.setFirstSuggestedTopicIfUnset).toHaveBeenCalledWith('user_1', 'topic_x');
      expect(overview.missions).toEqual([
        {
          topicId: 'topic_x',
          domainCode: 'M2',
          moduleLabel: 'M2 · Data Management',
          isPriority: true,
          description: 'Normalization',
          reasonText: 'Your first recommended topic, right after your pre-assessment.',
          competencyPercent: 30,
          activityCount: 10,
          estimatedMinutes: 20,
        },
      ]);
    });

    it('keeps showing the frozen first-suggested topic even after the roadmap re-ranks to a new priority', async () => {
      authService.findSafeUserById.mockResolvedValue({
        id: 'user_1',
        targetExamDate: null,
        goalCompetencyLevel: null,
        createdAt: new Date('2026-09-01T00:00:00Z'),
        firstSuggestedTopicId: 'topic_old',
      });
      progressSyncService.getStudyActivitySummary.mockResolvedValue({
        currentStreakDays: 0,
        activeDaysThisWeek: 0,
        completedSessionCount: 0,
        heatmap: [],
        hasData: false,
      });
      roadmapService.buildStudyPlan.mockResolvedValue({
        priority: {
          topicId: 'topic_new',
          topicName: 'Queries',
          moduleLabel: 'M2 · Data Management',
          competencyPercent: 10,
          reasonText: 'Because this is now your weakest area.',
          recommendedTopicCount: 3,
          estimatedMinutes: 60,
        },
        moduleSummaries: [],
        topics: [
          {
            id: 'topic_old',
            name: 'Normalization',
            moduleCode: 'M2',
            status: 'developing',
            competencyPercent: 65,
          },
          {
            id: 'topic_new',
            name: 'Queries',
            moduleCode: 'M2',
            status: 'priority',
            competencyPercent: 10,
          },
        ],
        totalQuestions: 0,
        totalPoints: 0,
        todayQueue: [],
        weekdayLessonCount: 0,
        weeklyFocus: [],
      });

      const overview = await service.getDashboardOverview('user_1');

      expect(authService.setFirstSuggestedTopicIfUnset).not.toHaveBeenCalled();
      expect(overview.missions[0]).toMatchObject({
        topicId: 'topic_old',
        description: 'Normalization',
        isPriority: false,
      });
      expect(overview.missions[1]).toMatchObject({ topicId: 'topic_new', description: 'Queries' });
    });

    it('stops resurfacing the frozen first-suggested topic once the exam date has passed', async () => {
      authService.findSafeUserById.mockResolvedValue({
        id: 'user_1',
        targetExamDate: new Date('2026-10-10T00:00:00Z'),
        goalCompetencyLevel: null,
        studyDays: [true, true, true, true, true, true, true],
        createdAt: new Date('2026-09-01T00:00:00Z'),
        firstSuggestedTopicId: 'topic_old',
      });
      vi.useFakeTimers().setSystemTime(new Date('2026-10-10T08:00:00Z')); // exam day itself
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
          domainCode: null,
          competencyPercent: null,
          reasonText: null,
          recommendedTopicCount: 0,
          estimatedMinutes: 0,
        },
        moduleSummaries: [],
        topics: [
          {
            id: 'topic_old',
            name: 'Normalization',
            moduleCode: 'M2',
            status: 'developing',
            competencyPercent: 65,
          },
        ],
        totalQuestions: 0,
        totalPoints: 0,
        todayQueue: [],
        weekdayLessonCount: 0,
        weeklyFocus: [],
      });

      const overview = await service.getDashboardOverview('user_1');

      expect(authService.setFirstSuggestedTopicIfUnset).not.toHaveBeenCalled();
      expect(overview.missions).toEqual([]);

      vi.useRealTimers();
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

    it('reports hasTakenPreAssessment false when the student has no stored pre-assessment result', async () => {
      progressSyncService.getStudyActivitySummary.mockResolvedValue({
        currentStreakDays: 0,
        activeDaysThisWeek: 0,
        completedSessionCount: 0,
        heatmap: [],
        hasData: false,
      });
      progressSyncService.getPreAssessmentResult.mockResolvedValue(null);

      const overview = await service.getDashboardOverview('user_1');

      expect(overview.hasTakenPreAssessment).toBe(false);
    });

    it('reports hasTakenPreAssessment true once the student has a stored pre-assessment result', async () => {
      progressSyncService.getStudyActivitySummary.mockResolvedValue({
        currentStreakDays: 0,
        activeDaysThisWeek: 0,
        completedSessionCount: 0,
        heatmap: [],
        hasData: false,
      });
      progressSyncService.getPreAssessmentResult.mockResolvedValue({
        version: 1,
        form: 'A',
        domains: [],
        totalEarned: 10,
        totalPossible: 20,
        submittedAt: new Date('2026-09-01T00:00:00Z'),
      });

      const overview = await service.getDashboardOverview('user_1');

      expect(overview.hasTakenPreAssessment).toBe(true);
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

  describe('Mock Exam answer review', () => {
    const summary = (status: string) => ({
      id: 'attempt_1',
      mode: 'MOCK_EXAM',
      status,
      sessionNumber: 4,
      answeredItemIds: [],
    });

    it('refuses the review while the attempt is still in progress (no feedback mid-exam)', async () => {
      progressSyncService.getPracticeSessionSummary.mockResolvedValue(summary('IN_PROGRESS'));

      await expect(service.getSessionResults('user_1', 'attempt_1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      await expect(
        service.getSessionResultItemDetail('user_1', 'attempt_1', 1),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(progressSyncService.getSessionResponseDetails).not.toHaveBeenCalled();
    });

    it('returns a titled review for a submitted attempt, without mastery-change data', async () => {
      progressSyncService.getPracticeSessionSummary.mockResolvedValue(summary('SUBMITTED'));

      const result = await service.getSessionResults('user_1', 'attempt_1');

      expect(result.mode).toBe('MOCK_EXAM');
      expect(result.title).toBe('Mock Exam #4 review');
      expect(result.topicDeltas).toBeNull();
      expect(progressSyncService.getSessionDomainDeltas).not.toHaveBeenCalled();
    });
  });
});
