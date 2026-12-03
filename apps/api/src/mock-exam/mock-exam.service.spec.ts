import { BadRequestException, ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { MOCK_EXAM_SUBJECTS } from '@topsprep/types';
import { vi } from 'vitest';
import { ContentBankService, GradingService } from '../content-bank/index.js';
import { PrismaService } from '../prisma/index.js';
import { ProgressSyncService } from '../progress-sync/index.js';
import { MockExamService } from './mock-exam.service.js';

// Wednesday 2026-10-14 10:00 Asia/Manila.
const NOW = new Date('2026-10-14T02:00:00Z');

const fullBank = MOCK_EXAM_SUBJECTS.flatMap((subject) =>
  Array.from({ length: 25 }, (_, index) => ({
    id: `${subject.code}-${index}`,
    topicId: `${subject.code}-t${index % 5}`,
    type: 'MULTIPLE_CHOICE',
    subjectCode: subject.code,
  })),
);

const mcqGradable = (id: string, answer: string) => ({
  id,
  topicId: 'topic_a',
  type: 'MULTIPLE_CHOICE',
  question: 'Q',
  aiExplanationText: 'E',
  context: null,
  content: { type: 'multiple-choice', data: { options: [{ id: 'A', text: 'a' }], answer } },
});

describe('MockExamService', () => {
  let service: MockExamService;
  let prisma: {
    practiceSession: {
      findFirst: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      count: ReturnType<typeof vi.fn>;
    };
    mockExamItem: {
      findMany: ReturnType<typeof vi.fn>;
      createMany: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
    };
    mockExamReport: {
      create: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
    };
    $executeRaw: ReturnType<typeof vi.fn>;
    $queryRaw: ReturnType<typeof vi.fn>;
    $transaction: ReturnType<typeof vi.fn>;
  };
  let contentBank: {
    listMockExamCandidates: ReturnType<typeof vi.fn>;
    getStudentItems: ReturnType<typeof vi.fn>;
    getGradableItems: ReturnType<typeof vi.fn>;
    listSyllabusTopicsInOrder: ReturnType<typeof vi.fn>;
  };
  let grading: { grade: ReturnType<typeof vi.fn> };
  let progressSync: {
    recordMockExamResponses: ReturnType<typeof vi.fn>;
    getMasteryEstimates: ReturnType<typeof vi.fn>;
    getMasterySnapshots: ReturnType<typeof vi.fn>;
    getPracticeOnlyMasteryEstimates: ReturnType<typeof vi.fn>;
  };

  const session = (overrides: Record<string, unknown> = {}) => ({
    id: 'attempt_1',
    userId: 'user_1',
    mode: 'MOCK_EXAM',
    status: 'IN_PROGRESS',
    startedAt: new Date(NOW.getTime() - 30 * 60 * 1000),
    completedAt: null,
    ...overrides,
  });

  beforeEach(async () => {
    vi.useFakeTimers().setSystemTime(NOW);
    prisma = {
      practiceSession: {
        findFirst: vi.fn().mockResolvedValue(null),
        findMany: vi.fn().mockResolvedValue([]),
        findUnique: vi.fn(),
        create: vi.fn().mockResolvedValue({ id: 'attempt_new' }),
        count: vi.fn().mockResolvedValue(1),
      },
      mockExamItem: {
        findMany: vi.fn().mockResolvedValue([]),
        createMany: vi.fn(),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      mockExamReport: {
        create: vi.fn(),
        findUnique: vi.fn(),
        findFirst: vi.fn().mockResolvedValue(null),
        findMany: vi.fn().mockResolvedValue([]),
      },
      $executeRaw: vi.fn(),
      $queryRaw: vi.fn(),
      $transaction: vi.fn((callback: (tx: unknown) => unknown) => callback(prisma)),
    };
    contentBank = {
      listMockExamCandidates: vi.fn().mockResolvedValue(fullBank),
      getStudentItems: vi.fn().mockResolvedValue([]),
      getGradableItems: vi.fn().mockResolvedValue([]),
      listSyllabusTopicsInOrder: vi.fn().mockResolvedValue([]),
    };
    grading = { grade: vi.fn() };
    progressSync = {
      recordMockExamResponses: vi.fn(),
      getMasteryEstimates: vi.fn().mockResolvedValue([]),
      getMasterySnapshots: vi.fn().mockResolvedValue([]),
      getPracticeOnlyMasteryEstimates: vi.fn().mockResolvedValue(new Map()),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MockExamService,
        { provide: PrismaService, useValue: prisma },
        { provide: ContentBankService, useValue: contentBank },
        { provide: GradingService, useValue: grading },
        { provide: ProgressSyncService, useValue: progressSync },
      ],
    }).compile();
    service = module.get(MockExamService);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('getEligibility', () => {
    it('is available when no attempt is open', async () => {
      const eligibility = await service.getEligibility('user_1');

      expect(eligibility.availability).toBe('available');
      expect(prisma.practiceSession.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'user_1', mode: 'MOCK_EXAM', status: 'IN_PROGRESS' },
        }),
      );
      expect(eligibility.structure).toMatchObject({
        totalItems: 75,
        totalPoints: 1000,
        durationMinutes: 150,
      });
    });

    it('stays available after an earlier attempt was submitted and the cooldown has passed — no weekly limit', async () => {
      prisma.practiceSession.findFirst
        .mockResolvedValueOnce(null) // no open attempt
        .mockResolvedValueOnce({
          id: 'attempt_1',
          completedAt: new Date(NOW.getTime() - 31 * 60 * 1000), // just past the 30-min cooldown
          mockExamReport: null,
        });

      const eligibility = await service.getEligibility('user_1');

      expect(eligibility.availability).toBe('available');
      expect(eligibility.lastResultAttemptId).toBe('attempt_1');
    });

    it('reports a cooldown with the time remaining right after a submission', async () => {
      prisma.practiceSession.findFirst
        .mockResolvedValueOnce(null) // no open attempt
        .mockResolvedValueOnce({
          id: 'attempt_1',
          completedAt: new Date(NOW.getTime() - 5 * 60 * 1000), // submitted 5 min ago
          mockExamReport: null,
        });

      const eligibility = await service.getEligibility('user_1');

      expect(eligibility.availability).toBe('cooldown');
      expect(eligibility.cooldownEndsAt).toBe(
        new Date(NOW.getTime() + 25 * 60 * 1000).toISOString(),
      );
    });

    it('falls back to the report generation time when completedAt is unset', async () => {
      prisma.practiceSession.findFirst
        .mockResolvedValueOnce(null) // no open attempt
        .mockResolvedValueOnce({
          id: 'attempt_1',
          completedAt: null,
          mockExamReport: { generatedAt: new Date(NOW.getTime() - 5 * 60 * 1000) },
        });

      const eligibility = await service.getEligibility('user_1');

      expect(eligibility.availability).toBe('cooldown');
    });

    it('points to the open attempt instead of offering a new one', async () => {
      prisma.practiceSession.findFirst.mockResolvedValueOnce(session());

      const eligibility = await service.getEligibility('user_1');

      expect(eligibility).toMatchObject({
        availability: 'in-progress',
        inProgressAttemptId: 'attempt_1',
      });
    });

    it('reports a bank too small for the official structure', async () => {
      contentBank.listMockExamCandidates.mockResolvedValue(fullBank.slice(0, 40));
      expect((await service.getEligibility('user_1')).availability).toBe('insufficient-items');
    });
  });

  describe('startAttempt', () => {
    it('requires the confirmation', async () => {
      await expect(service.startAttempt('user_1', false)).rejects.toThrow(BadRequestException);
      expect(prisma.practiceSession.create).not.toHaveBeenCalled();
    });

    it('creates a timed attempt holding the 75-item official paper', async () => {
      const result = await service.startAttempt('user_1', true);

      expect(result).toEqual({ attemptId: 'attempt_new', resumed: false });
      expect(prisma.$executeRaw).toHaveBeenCalled(); // per-student lock
      expect(prisma.practiceSession.create).toHaveBeenCalledWith({
        data: { userId: 'user_1', mode: 'MOCK_EXAM' },
      });
      const rows = prisma.mockExamItem.createMany.mock.calls[0]?.[0].data as unknown[];
      expect(rows).toHaveLength(75);
    });

    it('resumes the open attempt rather than starting a second', async () => {
      prisma.practiceSession.findFirst.mockResolvedValue(session());

      expect(await service.startAttempt('user_1', true)).toEqual({
        attemptId: 'attempt_1',
        resumed: true,
      });
      expect(prisma.practiceSession.create).not.toHaveBeenCalled();
    });

    it('starts another attempt whenever none is open — no weekly limit', async () => {
      const result = await service.startAttempt('user_1', true);

      expect(result).toEqual({ attemptId: 'attempt_new', resumed: false });
      expect(prisma.practiceSession.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'user_1', mode: 'MOCK_EXAM', status: 'IN_PROGRESS' },
        }),
      );
    });

    it('rejects starting a fresh attempt during the post-submission cooldown', async () => {
      prisma.practiceSession.findFirst
        .mockResolvedValueOnce(null) // no open attempt
        .mockResolvedValueOnce({
          completedAt: new Date(NOW.getTime() - 5 * 60 * 1000), // submitted 5 min ago
          mockExamReport: null,
        });

      await expect(service.startAttempt('user_1', true)).rejects.toThrow(ConflictException);
      expect(prisma.practiceSession.create).not.toHaveBeenCalled();
    });

    it('allows starting a fresh attempt once the cooldown has passed', async () => {
      prisma.practiceSession.findFirst
        .mockResolvedValueOnce(null) // no open attempt
        .mockResolvedValueOnce({
          completedAt: new Date(NOW.getTime() - 31 * 60 * 1000), // just past the 30-min cooldown
          mockExamReport: null,
        });

      const result = await service.startAttempt('user_1', true);

      expect(result).toEqual({ attemptId: 'attempt_new', resumed: false });
    });

    it('never applies the cooldown when resuming an open attempt', async () => {
      // Only the first findFirst (the open-attempt check) is consulted; resuming returns before
      // the cooldown lookup ever runs.
      prisma.practiceSession.findFirst.mockResolvedValueOnce(session());

      expect(await service.startAttempt('user_1', true)).toEqual({
        attemptId: 'attempt_1',
        resumed: true,
      });
    });
  });

  describe('getAttempt', () => {
    it('returns the saved language of a code answer', async () => {
      prisma.practiceSession.findUnique.mockResolvedValue(session());
      prisma.practiceSession.count.mockResolvedValue(1);
      prisma.mockExamItem.findMany.mockResolvedValue([
        {
          questionId: 'c1',
          domainId: 1,
          position: 0,
          answer: { value: 'print(1)', language: 'java' },
          flagged: false,
          savedAt: NOW,
        },
      ]);
      contentBank.getStudentItems.mockResolvedValue([]);

      const attempt = await service.getAttempt('user_1', 'attempt_1');

      expect(attempt.answers.c1).toMatchObject({ value: 'print(1)', language: 'java' });
    });

    it('serves questions without answer keys plus the time left', async () => {
      prisma.practiceSession.findUnique.mockResolvedValue(session());
      prisma.practiceSession.count.mockResolvedValue(3);
      prisma.mockExamItem.findMany.mockResolvedValue([
        {
          questionId: 'i1',
          domainId: 2,
          position: 0,
          answer: { value: 'B' },
          flagged: true,
          savedAt: NOW,
        },
      ]);
      contentBank.getStudentItems.mockResolvedValue([
        {
          id: 'i1',
          question: 'Q?',
          maxPoints: 5,
          content: { type: 'multiple-choice', options: [{ id: 'A', text: 'a' }] },
        },
      ]);

      const attempt = await service.getAttempt('user_1', 'attempt_1');

      expect(attempt.questions).toEqual([
        {
          id: 'i1',
          subjectCode: 'M2',
          subjectName: 'Data Management',
          points: 5,
          typeLabel: 'Multiple choice',
          context: null,
          type: 'mcq',
          prompt: 'Q?',
          options: [{ id: 'A', text: 'a' }],
        },
      ]);
      expect(attempt.meta).toMatchObject({
        sessionNumber: 3,
        totalSeconds: 9000,
        startedAt: new Date(NOW.getTime() - 30 * 60 * 1000).toISOString(),
      });
      expect(attempt.answers.i1?.value).toBe('B');
      expect(attempt.flaggedQuestionIds).toEqual(['i1']);
      expect(attempt.meta.durationSeconds).toBe(120 * 60); // 30 of 150 minutes used
    });
  });

  describe('practical items', () => {
    it('toMockExamQuestion for diagram and code items never includes model XML or model code', async () => {
      prisma.practiceSession.findUnique.mockResolvedValue(session());
      prisma.mockExamItem.findMany.mockResolvedValue([
        { questionId: 'd1', domainId: 1, position: 0, answer: null, flagged: false, savedAt: null },
        { questionId: 'c1', domainId: 2, position: 1, answer: null, flagged: false, savedAt: null },
      ]);
      contentBank.getStudentItems.mockResolvedValue([
        {
          id: 'd1',
          question: 'Draw it',
          maxPoints: 10,
          modelDiagramXml: '<mxfile>SECRET</mxfile>',
          content: {
            type: 'diagram',
            practicalKind: 'UML_CLASS',
            totalScore: 10,
            modelDiagramXml: '<mxfile>SECRET</mxfile>',
          },
        },
        {
          id: 'c1',
          question: 'Code it',
          maxPoints: 10,
          content: {
            type: 'code',
            practicalKind: 'CODE',
            totalScore: 10,
            modelCode: 'SECRET_CODE',
          },
        },
      ]);

      const attempt = await service.getAttempt('user_1', 'attempt_1');

      expect(attempt.questions).toMatchObject([
        {
          id: 'd1',
          type: 'diagram',
          practicalKind: 'UML_CLASS',
          prompt: 'Draw it',
          typeLabel: 'Diagram design',
        },
        {
          id: 'c1',
          type: 'code',
          practicalKind: 'CODE',
          prompt: 'Code it',
          typeLabel: 'Program design',
        },
      ]);
      const serialized = JSON.stringify(attempt.questions);
      expect(serialized).not.toContain('SECRET');
      expect(serialized).not.toMatch(/modelDiagramXml|modelCode/);
    });
  });

  describe('saveAnswer', () => {
    const openSession = () => prisma.practiceSession.findUnique.mockResolvedValue(session());

    it('saves a diagram answer of exactly 90000 chars and rejects 90001 with 400', async () => {
      openSession();
      contentBank.getStudentItems.mockResolvedValue([
        { id: 'd1', content: { type: 'diagram', practicalKind: 'UML_CLASS' } },
      ]);

      await service.saveAnswer('user_1', 'attempt_1', 'd1', { value: 'x'.repeat(90_000) });
      expect(prisma.mockExamItem.updateMany).toHaveBeenCalledTimes(1);

      await expect(
        service.saveAnswer('user_1', 'attempt_1', 'd1', { value: 'x'.repeat(90_001) }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.mockExamItem.updateMany).toHaveBeenCalledTimes(1);
    });

    it('rejects a code answer over 10000 chars with 400 but saves exactly 10000', async () => {
      openSession();
      contentBank.getStudentItems.mockResolvedValue([
        { id: 'c1', content: { type: 'code', practicalKind: 'CODE' } },
      ]);

      await service.saveAnswer('user_1', 'attempt_1', 'c1', {
        value: 'x'.repeat(10_000),
        language: 'python',
      });
      expect(prisma.mockExamItem.updateMany).toHaveBeenCalledTimes(1);

      await expect(
        service.saveAnswer('user_1', 'attempt_1', 'c1', { value: 'x'.repeat(10_001) }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.mockExamItem.updateMany).toHaveBeenCalledTimes(1);
    });

    it('rejects an unsupported language on a code answer', async () => {
      openSession();
      contentBank.getStudentItems.mockResolvedValue([
        { id: 'c1', content: { type: 'code', practicalKind: 'CODE' } },
      ]);

      await expect(
        service.saveAnswer('user_1', 'attempt_1', 'c1', { value: 'x', language: 'cobol' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects answers after the deadline', async () => {
      prisma.practiceSession.findUnique.mockResolvedValue(
        session({ startedAt: new Date(NOW.getTime() - 160 * 60 * 1000) }),
      );

      await expect(service.saveAnswer('user_1', 'attempt_1', 'i1', { value: 'A' })).rejects.toThrow(
        ConflictException,
      );
      expect(prisma.mockExamItem.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('submitAttempt', () => {
    it('grades saved answers, scores to 1000, and records responses and the report together', async () => {
      prisma.practiceSession.findUnique.mockResolvedValue(session());
      prisma.mockExamItem.findMany.mockResolvedValue([
        { questionId: 'right', domain: { code: 'M1' }, position: 0, answer: { value: 'A' } },
        { questionId: 'wrong', domain: { code: 'M1' }, position: 1, answer: { value: 'B' } },
        { questionId: 'blank', domain: { code: 'M4' }, position: 2, answer: null },
      ]);
      contentBank.getGradableItems.mockResolvedValue([
        mcqGradable('right', 'A'),
        mcqGradable('wrong', 'A'),
        mcqGradable('blank', 'A'),
      ]);
      grading.grade.mockImplementation(async (item: { id: string }) => ({
        status: 'graded',
        pointsAwarded: item.id === 'right' ? 5 : 0,
        maxPoints: 5,
        isCorrect: item.id === 'right',
        methods: ['exact-match'],
        rubric: [],
        matchedAnswers: [],
        matchedByIndex: [],
        feedback: null,
      }));

      await service.submitAttempt('user_1', 'attempt_1');

      // M1 50% of 365 → 183; M4 unanswered → 0.
      const submission = progressSync.recordMockExamResponses.mock.calls[0]?.[0];
      expect(submission.responses).toHaveLength(2); // the blank item isn't evidence
      expect(submission.responses[0]).toMatchObject({ isCorrect: true });
      expect(submission.scorePercent).toBe(18.3);
      expect(prisma.mockExamReport.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          projectedScore: 183,
          readinessEstimate: 1,
          answeredCount: 2,
          totalCount: 3,
        }),
      });
    });

    it('toRawAnswer maps stored diagram and code values to typed answers for grading', async () => {
      prisma.practiceSession.findUnique.mockResolvedValue(session());
      prisma.mockExamItem.findMany.mockResolvedValue([
        { questionId: 'd1', domain: { code: 'M1' }, position: 0, answer: { value: '<mxfile/>' } },
        {
          questionId: 'c1',
          domain: { code: 'M1' },
          position: 1,
          answer: { value: 'print(1)', language: 'java' },
        },
      ]);
      const base = { topicId: 'topic_a', type: 'CRITICAL_THINKING', question: 'Q', context: null };
      contentBank.getGradableItems.mockResolvedValue([
        {
          ...base,
          id: 'd1',
          content: {
            type: 'diagram',
            data: { modelDiagramXml: '<m/>', practicalKind: 'UML_CLASS' },
            score: 10,
          },
        },
        { ...base, id: 'c1', content: { type: 'code', data: { modelCode: 'x' }, score: 10 } },
      ]);
      grading.grade.mockResolvedValue({
        status: 'graded',
        pointsAwarded: 5,
        maxPoints: 10,
        isCorrect: false,
        methods: [],
        rubric: [],
        matchedAnswers: [],
        matchedByIndex: [],
        feedback: null,
      });

      await service.submitAttempt('user_1', 'attempt_1');

      expect(grading.grade).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'd1' }),
        expect.objectContaining({ type: 'diagram', xml: '<mxfile/>' }),
      );
      expect(grading.grade).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'c1' }),
        expect.objectContaining({ type: 'code', code: 'print(1)', language: 'java' }),
      );
    });

    it('stores answers the browser could not autosave before grading, so they still count', async () => {
      prisma.practiceSession.findUnique.mockResolvedValue(session());
      prisma.mockExamItem.findMany.mockResolvedValue([
        { questionId: 'right', domain: { code: 'M1' }, position: 0, answer: null },
      ]);
      contentBank.getGradableItems.mockResolvedValue([mcqGradable('right', 'A')]);

      await service.submitAttempt('user_1', 'attempt_1', [{ questionId: 'right', value: 'A' }]);

      expect(prisma.mockExamItem.updateMany).toHaveBeenCalledWith({
        where: { sessionId: 'attempt_1', questionId: 'right' },
        data: { answer: { value: 'A' }, savedAt: expect.any(Date) },
      });
    });

    it('skips an unsaved answer that fails the size check but still submits the exam', async () => {
      prisma.practiceSession.findUnique.mockResolvedValue(session());
      prisma.mockExamItem.findMany.mockResolvedValue([
        { questionId: 'code', domain: { code: 'M1' }, position: 0, answer: null },
      ]);
      contentBank.getStudentItems.mockResolvedValue([
        { id: 'code', content: { type: 'code', practicalKind: 'CODE', totalScore: 40 } },
      ]);
      contentBank.getGradableItems.mockResolvedValue([]);

      await expect(
        service.submitAttempt('user_1', 'attempt_1', [
          { questionId: 'code', value: 'x'.repeat(10_001), language: 'python' },
        ]),
      ).resolves.toBeDefined();

      expect(prisma.mockExamItem.updateMany).not.toHaveBeenCalled();
    });

    it('refuses to grade an attempt twice', async () => {
      prisma.practiceSession.findUnique.mockResolvedValue(session({ status: 'SUBMITTED' }));
      await expect(service.submitAttempt('user_1', 'attempt_1')).rejects.toThrow(ConflictException);
      expect(grading.grade).not.toHaveBeenCalled();
    });
  });

  describe('getHistory', () => {
    it('returns an empty overview with no attempts yet', async () => {
      const overview = await service.getHistory('user_1');

      expect(overview).toEqual({
        history: [],
        latest: null,
        biggestGainTopic: null,
        bySectionChange: {},
        roughPracticeProgress: 0,
      });
    });

    it('diffs consecutive attempts, newest first, with the oldest at null', async () => {
      prisma.mockExamReport.findMany.mockResolvedValue([
        {
          sessionId: 'attempt_3',
          generatedAt: new Date('2026-10-25T06:14:00Z'),
          projectedScore: 612,
          readinessEstimate: 4,
          session: { completedAt: new Date('2026-10-25T06:14:00Z') },
        },
        {
          sessionId: 'attempt_2',
          generatedAt: new Date('2026-10-18T02:02:00Z'),
          projectedScore: 564,
          readinessEstimate: 3,
          session: { completedAt: new Date('2026-10-18T02:02:00Z') },
        },
        {
          sessionId: 'attempt_1',
          generatedAt: new Date('2026-09-27T03:05:00Z'),
          projectedScore: 492,
          readinessEstimate: 2,
          session: { completedAt: new Date('2026-09-27T03:05:00Z') },
        },
      ]);

      const overview = await service.getHistory('user_1');

      expect(overview.history).toEqual([
        expect.objectContaining({
          attemptId: 'attempt_3',
          projectedScore: 612,
          changeFromPrevious: 48,
        }),
        expect.objectContaining({
          attemptId: 'attempt_2',
          projectedScore: 564,
          changeFromPrevious: 72,
        }),
        expect.objectContaining({
          attemptId: 'attempt_1',
          projectedScore: 492,
          changeFromPrevious: null,
        }),
      ]);
      // `latest` is the same Mock-Exam-only `examHistoryScore` aggregate the Dashboard shows, not
      // attempt_3's raw 612 — see `getAggregateEstimatedScore`'s own tests for this math in
      // isolation.
      // currentPoints: examHistoryScore(492, 564, 612) = 1247.88 / 2.19 ≈ 569.81 → round 570.
      // previousPoints (as of attempt_2): examHistoryScore(492, 564) = 908.4 / 1.7 ≈ 534.35 → 534.
      expect(overview.latest).toEqual({
        estimatedScore: 570,
        rangeLow: 545,
        rangeHigh: 595,
        changeFromPrevious: 36,
      });
    });

    it('finds the biggest-gain topic since the previous attempt, by section mastery delta', async () => {
      prisma.mockExamReport.findMany.mockResolvedValue([
        {
          sessionId: 'attempt_2',
          generatedAt: new Date('2026-10-18T00:00:00Z'),
          projectedScore: 600,
          readinessEstimate: 4,
          session: { completedAt: new Date('2026-10-18T00:00:00Z') },
        },
        {
          sessionId: 'attempt_1',
          generatedAt: new Date('2026-10-01T00:00:00Z'),
          projectedScore: 500,
          readinessEstimate: 3,
          session: { completedAt: new Date('2026-10-01T00:00:00Z') },
        },
      ]);
      contentBank.listSyllabusTopicsInOrder.mockResolvedValue([
        {
          id: 'topic_a',
          code: '3.5.1',
          name: 'Cryptography',
          areaCode: 'M3',
          areaName: 'Systems Architecture & Information Security',
          sectionId: 'section_a',
          sectionCode: '3.5',
          sectionName: 'Cryptography',
        },
        {
          id: 'topic_b',
          code: '1.2.1',
          name: 'OOP',
          areaCode: 'M1',
          areaName: 'Software Development',
          sectionId: 'section_b',
          sectionCode: '1.2',
          sectionName: 'Object-Oriented Design',
        },
      ]);
      progressSync.getMasteryEstimates.mockResolvedValue([
        { topicId: 'topic_a', estimate: 0.7, observationCount: 5, lastComputedAt: new Date() },
        { topicId: 'topic_b', estimate: 0.5, observationCount: 5, lastComputedAt: new Date() },
      ]);
      // Before the previous attempt (2026-10-18): topic_a was at 0.2, topic_b already at 0.5.
      progressSync.getMasterySnapshots.mockResolvedValue([
        {
          topicId: 'topic_a',
          estimate: 0.2,
          isBaseline: true,
          recordedAt: new Date('2026-10-01T00:00:00Z'),
        },
        {
          topicId: 'topic_b',
          estimate: 0.5,
          isBaseline: true,
          recordedAt: new Date('2026-10-01T00:00:00Z'),
        },
      ]);

      const overview = await service.getHistory('user_1');

      expect(overview.biggestGainTopic).toEqual(
        expect.objectContaining({ topicId: 'topic_a', domainCode: 'M3', masteryPercent: 70 }),
      );
      expect(overview.bySectionChange).toEqual({ section_a: 50, section_b: 0 });
    });
  });

  describe('getAggregateEstimatedScore', () => {
    it('has no Mock-Exam-only score yet, but still reports Rough Practice Progress, with zero attempts', async () => {
      prisma.mockExamReport.findMany.mockResolvedValue([]);
      contentBank.listSyllabusTopicsInOrder.mockResolvedValue([
        { id: 'topic_a', areaCode: 'M3', sectionId: 'section_a' },
        { id: 'topic_b', areaCode: 'M1', sectionId: 'section_b' },
      ]);
      progressSync.getPracticeOnlyMasteryEstimates.mockResolvedValue(
        new Map([
          ['topic_a', 0.7],
          ['topic_b', 0.5],
        ]),
      );

      // roughPracticeProgress: round(0.7 * 235 [M3] + 0.5 * 365 [M1]) = round(347) = 347.
      await expect(service.getAggregateEstimatedScore('user_1')).resolves.toEqual({
        currentPoints: null,
        scoreChangePoints: null,
        scoreChangeSinceLabel: null,
        roughPracticeProgress: 347,
      });
    });

    it('is the single attempt own score, with a null score change', async () => {
      prisma.mockExamReport.findMany.mockResolvedValue([
        { projectedScore: 455, generatedAt: new Date('2026-10-18T00:00:00Z') },
      ]);
      // Default beforeEach mocks: no topics/practice estimates, so roughPracticeProgress is 0; a
      // single attempt's examHistoryScore is just that attempt's own projectedScore.

      await expect(service.getAggregateEstimatedScore('user_1')).resolves.toEqual({
        currentPoints: 455,
        scoreChangePoints: null,
        scoreChangeSinceLabel: null,
        roughPracticeProgress: 0,
      });
    });

    it('diffs the Mock-Exam-only score against the aggregate as of the previous attempt, alongside an unrelated Rough Practice Progress figure', async () => {
      prisma.mockExamReport.findMany.mockResolvedValue([
        { projectedScore: 564, generatedAt: new Date('2026-10-01T00:00:00Z') },
        { projectedScore: 612, generatedAt: new Date('2026-10-25T06:14:00Z') },
      ]);
      contentBank.listSyllabusTopicsInOrder.mockResolvedValue([
        { id: 'topic_a', areaCode: 'M3', sectionId: 'section_a' },
        { id: 'topic_b', areaCode: 'M1', sectionId: 'section_b' },
      ]);
      progressSync.getPracticeOnlyMasteryEstimates.mockResolvedValue(
        new Map([
          ['topic_a', 0.7],
          ['topic_b', 0.5],
        ]),
      );

      const result = await service.getAggregateEstimatedScore('user_1');

      // currentPoints: examHistoryScore(564, 612) = 1006.8 / 1.7 ≈ 592.24 → round 592.
      // previousPoints (as of Oct 1): examHistoryScore(564) = 564 (single attempt).
      // roughPracticeProgress: round(0.7 * 235 [M3] + 0.5 * 365 [M1]) = round(347) = 347 —
      // unaffected by exam history, since it's computed from practice-only evidence alone.
      expect(result).toEqual({
        currentPoints: 592,
        scoreChangePoints: 28,
        scoreChangeSinceLabel: 'since Oct 1',
        roughPracticeProgress: 347,
      });
    });
  });

  describe('getBenchmark', () => {
    it('returns null before the student has submitted a Mock Exam themselves', async () => {
      prisma.mockExamReport.findFirst.mockResolvedValue(null);

      await expect(service.getBenchmark('user_1')).resolves.toBeNull();
    });

    it('computes a percentile and per-subject rows against other students’ latest attempts only', async () => {
      const user = { schoolId: null, schoolRef: null, region: null };
      prisma.mockExamReport.findFirst.mockResolvedValue({
        projectedScore: 600,
        perDomainBreakdown: [
          { code: 'M1', percent: 80 },
          { code: 'M2', percent: 60 },
          { code: 'M3', percent: 50 },
          { code: 'M4', percent: 40 },
        ],
        session: { userId: 'user_1', user },
      });
      // The SQL hands back exactly one (latest) report id per student; the service then loads
      // only those.
      prisma.$queryRaw.mockResolvedValue([{ id: 'r2' }, { id: 'r3' }, { id: 'r1' }]);
      prisma.mockExamReport.findMany.mockResolvedValue([
        {
          projectedScore: 900,
          perDomainBreakdown: [{ code: 'M1', percent: 95 }],
          session: { userId: 'user_2', user },
        },
        {
          projectedScore: 500,
          perDomainBreakdown: [{ code: 'M1', percent: 55 }],
          session: { userId: 'user_3', user },
        },
        {
          // The requesting student's own report must never count toward their own benchmark.
          projectedScore: 600,
          perDomainBreakdown: [{ code: 'M1', percent: 80 }],
          session: { userId: 'user_1', user },
        },
      ]);

      const result = await service.getBenchmark('user_1');
      const all = result?.groups.find((group) => group.scope === 'all');

      // Loads only the ids the SQL picked, never the whole table.
      expect(prisma.mockExamReport.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: { in: ['r2', 'r3', 'r1'] } } }),
      );
      expect(result?.yourScore).toBe(600);
      expect(all?.sampleSize).toBe(2);
      // 600 beats user_3's 500 but not user_2's 900 → 1 of 2 at-or-below → 50th percentile.
      expect(all?.percentile).toBe(50);
      expect(all?.rows).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ code: 'M1', yourPercent: 80, benchmarkPercent: 75 }),
        ]),
      );
    });
  });
});
