import { BadRequestException, ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { MOCK_EXAM_SUBJECTS } from '@topsprep/types';
import { vi } from 'vitest';
import { AiGatewayService } from '../ai-gateway/index.js';
import { ContentBankService, GradingService } from '../content-bank/index.js';
import { PrismaService } from '../prisma/index.js';
import { ProgressSyncService } from '../progress-sync/index.js';
import { MockExamService } from './mock-exam.service.js';

// Wednesday 2026-10-14 10:00 Asia/Manila → that week began Monday 2026-10-12 00:00 Manila.
const NOW = new Date('2026-10-14T02:00:00Z');
const WEEK_START = new Date('2026-10-11T16:00:00Z');

const fullBank = MOCK_EXAM_SUBJECTS.flatMap((subject) =>
  Array.from({ length: 25 }, (_, index) => ({
    id: `${subject.code}-${index}`,
    topicId: `${subject.code}-t${index % 5}`,
    type: 'MCQ',
    subjectCode: subject.code,
  })),
);

const mcqGradable = (id: string, answer: string) => ({
  id,
  topicId: 'topic_a',
  type: 'MCQ',
  question: 'Q',
  explanation: 'E',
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
    };
    mockExamItem: {
      findMany: ReturnType<typeof vi.fn>;
      createMany: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
    };
    mockExamReport: { create: ReturnType<typeof vi.fn>; findUnique: ReturnType<typeof vi.fn> };
    $executeRaw: ReturnType<typeof vi.fn>;
    $transaction: ReturnType<typeof vi.fn>;
  };
  let contentBank: {
    listMockExamCandidates: ReturnType<typeof vi.fn>;
    getStudentItems: ReturnType<typeof vi.fn>;
    getGradableItems: ReturnType<typeof vi.fn>;
  };
  let grading: { grade: ReturnType<typeof vi.fn> };
  let progressSync: { recordMockExamResponses: ReturnType<typeof vi.fn> };
  let aiGateway: { writeMockExamReport: ReturnType<typeof vi.fn> };

  const session = (overrides: Record<string, unknown> = {}) => ({
    id: 'attempt_1',
    userId: 'user_1',
    mode: 'MOCK_EXAM',
    status: 'IN_PROGRESS',
    startedAt: new Date(NOW.getTime() - 30 * 60 * 1000),
    completedAt: null,
    timeLimitSeconds: 9000,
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
      },
      mockExamItem: {
        findMany: vi.fn().mockResolvedValue([]),
        createMany: vi.fn(),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      mockExamReport: { create: vi.fn(), findUnique: vi.fn() },
      $executeRaw: vi.fn(),
      $transaction: vi.fn((callback: (tx: unknown) => unknown) => callback(prisma)),
    };
    contentBank = {
      listMockExamCandidates: vi.fn().mockResolvedValue(fullBank),
      getStudentItems: vi.fn().mockResolvedValue([]),
      getGradableItems: vi.fn().mockResolvedValue([]),
    };
    grading = { grade: vi.fn() };
    progressSync = { recordMockExamResponses: vi.fn() };
    aiGateway = { writeMockExamReport: vi.fn().mockResolvedValue(null) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MockExamService,
        { provide: PrismaService, useValue: prisma },
        { provide: ContentBankService, useValue: contentBank },
        { provide: GradingService, useValue: grading },
        { provide: ProgressSyncService, useValue: progressSync },
        { provide: AiGatewayService, useValue: aiGateway },
      ],
    }).compile();
    service = module.get(MockExamService);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('getEligibility', () => {
    it('is available when no attempt started this calendar week', async () => {
      const eligibility = await service.getEligibility('user_1');

      expect(eligibility.availability).toBe('available');
      expect(prisma.practiceSession.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ startedAt: { gte: WEEK_START } }),
        }),
      );
      expect(eligibility.structure).toMatchObject({
        totalItems: 75,
        totalPoints: 1000,
        durationMinutes: 150,
      });
    });

    it('locks until next Monday once this week’s attempt is used', async () => {
      prisma.practiceSession.findFirst
        .mockResolvedValueOnce(session({ status: 'SUBMITTED' }))
        .mockResolvedValueOnce({ id: 'attempt_1' });

      const eligibility = await service.getEligibility('user_1');

      expect(eligibility.availability).toBe('weekly-limit');
      expect(eligibility.nextAvailableAt).toBe('2026-10-18T16:00:00.000Z'); // Mon 19 Oct, Manila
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
        data: { userId: 'user_1', mode: 'MOCK_EXAM', timeLimitSeconds: 9000 },
      });
      const rows = prisma.mockExamItem.createMany.mock.calls[0]?.[0].data as unknown[];
      expect(rows).toHaveLength(75);
    });

    it('resumes this week’s open attempt rather than starting a second', async () => {
      prisma.practiceSession.findFirst.mockResolvedValue(session());

      expect(await service.startAttempt('user_1', true)).toEqual({
        attemptId: 'attempt_1',
        resumed: true,
      });
      expect(prisma.practiceSession.create).not.toHaveBeenCalled();
    });

    it('refuses a second attempt in the same week', async () => {
      prisma.practiceSession.findFirst.mockResolvedValue(session({ status: 'SUBMITTED' }));

      await expect(service.startAttempt('user_1', true)).rejects.toThrow(ConflictException);
    });
  });

  describe('getAttempt', () => {
    it('serves questions without answer keys plus the time left', async () => {
      prisma.practiceSession.findUnique.mockResolvedValue(session());
      prisma.mockExamItem.findMany.mockResolvedValue([
        {
          itemId: 'i1',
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
          content: { type: 'multiple-choice', options: [{ id: 'A', text: 'a' }] },
        },
      ]);

      const attempt = await service.getAttempt('user_1', 'attempt_1');

      expect(attempt.questions).toEqual([
        { id: 'i1', type: 'mcq', prompt: 'Q?', options: [{ id: 'A', text: 'a' }] },
      ]);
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
        { itemId: 'right', subjectCode: 'M1', position: 0, answer: { value: 'A' } },
        { itemId: 'wrong', subjectCode: 'M1', position: 1, answer: { value: 'B' } },
        { itemId: 'blank', subjectCode: 'M4', position: 2, answer: null },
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
        testCases: null,
        feedback: null,
      }));

      await service.submitAttempt('user_1', 'attempt_1');

      // M1 50% of 365 → 183; M4 unanswered → 0.
      const submission = progressSync.recordMockExamResponses.mock.calls[0]?.[0];
      expect(submission.responses).toHaveLength(2); // the blank item isn't evidence
      expect(submission.responses[0]).toMatchObject({ countsTowardMastery: true, isCorrect: true });
      expect(submission.scorePercent).toBe(18.3);
      expect(prisma.mockExamReport.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          projectedScore: 183,
          readinessEstimate: 1,
          answeredCount: 2,
          totalCount: 3,
          model: null, // deterministic narrative — AI unavailable
        }),
      });
    });

    it('refuses to grade an attempt twice', async () => {
      prisma.practiceSession.findUnique.mockResolvedValue(session({ status: 'SUBMITTED' }));
      await expect(service.submitAttempt('user_1', 'attempt_1')).rejects.toThrow(ConflictException);
      expect(grading.grade).not.toHaveBeenCalled();
    });
  });
});
