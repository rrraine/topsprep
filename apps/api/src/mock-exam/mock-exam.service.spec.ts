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

    it('stays available after an earlier attempt was submitted — no weekly limit', async () => {
      prisma.practiceSession.findFirst
        .mockResolvedValueOnce(null) // no open attempt
        .mockResolvedValueOnce({ id: 'attempt_1' }); // last submitted result

      const eligibility = await service.getEligibility('user_1');

      expect(eligibility.availability).toBe('available');
      expect(eligibility.lastResultAttemptId).toBe('attempt_1');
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
  });

  describe('getAttempt', () => {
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

  describe('saveAnswer', () => {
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
      // `latest` is the same confidence-weighted blend the Dashboard shows, not attempt_3's raw
      // 612 — see `getAggregateEstimatedScore`'s own tests for the blend math in isolation.
      // currentPoints: examHistoryScore(492, 564, 612) = 1247.88 / 2.19 ≈ 569.81 → round 570
      // (examConfidence 3/3 attempts = full trust in exam history, no mastery data mocked here).
      // previousPoints (as of attempt_2): examHistoryScore(492, 564) = 908.4 / 1.7 ≈ 534.35,
      // examConfidence 2/3 → round(2/3 * 534.35) = 356.
      expect(overview.latest).toEqual({
        estimatedScore: 570,
        rangeLow: 545,
        rangeHigh: 595,
        changeFromPrevious: 214,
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
    it('is practice-only (mastery-implied) before the student has ever taken a Mock Exam', async () => {
      prisma.mockExamReport.findMany.mockResolvedValue([]);
      contentBank.listSyllabusTopicsInOrder.mockResolvedValue([
        { id: 'topic_a', areaCode: 'M3', sectionId: 'section_a' },
        { id: 'topic_b', areaCode: 'M1', sectionId: 'section_b' },
      ]);
      progressSync.getMasteryEstimates.mockResolvedValue([
        { topicId: 'topic_a', estimate: 0.7, observationCount: 5, lastComputedAt: new Date() },
        { topicId: 'topic_b', estimate: 0.5, observationCount: 5, lastComputedAt: new Date() },
      ]);

      // round(0.7 * 235 [M3] + 0.5 * 365 [M1]) = round(347) = 347.
      await expect(service.getAggregateEstimatedScore('user_1')).resolves.toEqual({
        currentPoints: 347,
        scoreChangePoints: null,
        scoreChangeSinceLabel: null,
      });
    });

    it('returns a null score change with fewer than two attempts', async () => {
      prisma.mockExamReport.findMany.mockResolvedValue([
        { projectedScore: 455, generatedAt: new Date('2026-10-18T00:00:00Z') },
      ]);
      // Default beforeEach mocks: no topics/estimates, so masteryImpliedScore is 0 and the single
      // attempt is blended at 1/3 confidence: round((1/3) * 455 + (2/3) * 0) = 152.

      await expect(service.getAggregateEstimatedScore('user_1')).resolves.toEqual({
        currentPoints: 152,
        scoreChangePoints: null,
        scoreChangeSinceLabel: null,
      });
    });

    it('blends recency-weighted exam history with mastery, and diffs against the aggregate as of the previous attempt', async () => {
      prisma.mockExamReport.findMany.mockResolvedValue([
        { projectedScore: 564, generatedAt: new Date('2026-10-01T00:00:00Z') },
        { projectedScore: 612, generatedAt: new Date('2026-10-25T06:14:00Z') },
      ]);
      contentBank.listSyllabusTopicsInOrder.mockResolvedValue([
        { id: 'topic_a', areaCode: 'M3', sectionId: 'section_a' },
        { id: 'topic_b', areaCode: 'M1', sectionId: 'section_b' },
      ]);
      progressSync.getMasteryEstimates.mockResolvedValue([
        { topicId: 'topic_a', estimate: 0.7, observationCount: 5, lastComputedAt: new Date() },
        { topicId: 'topic_b', estimate: 0.5, observationCount: 5, lastComputedAt: new Date() },
      ]);
      // As of the previous attempt (Oct 1): topic_a was only at 0.2, topic_b already at 0.5.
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

      const result = await service.getAggregateEstimatedScore('user_1');

      // Current: mastery 347 blended with both attempts at 2/3 confidence → 510. Previous: mastery
      // (as of Oct 1) 230 blended with just the Oct 1 attempt at 1/3 confidence → 341.
      expect(result).toEqual({
        currentPoints: 510,
        scoreChangePoints: 169,
        scoreChangeSinceLabel: 'since Oct 1',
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
