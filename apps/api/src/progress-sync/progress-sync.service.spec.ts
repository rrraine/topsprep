import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@topsprep/db';
import { vi } from 'vitest';
import { PrismaService } from '../prisma/index.js';
import { BKT_GUESS, BKT_PRIOR_L0, bktUpdate } from './bkt.util.js';
import {
  NOT_SIMULATION_SESSION,
  ProgressSyncService,
  isSimulationConfig,
} from './progress-sync.service.js';

describe('ProgressSyncService', () => {
  let service: ProgressSyncService;
  let prisma: {
    practiceSession: {
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
      count: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
    };
    question: {
      findMany: ReturnType<typeof vi.fn>;
      count: ReturnType<typeof vi.fn>;
    };
    questionResponse: {
      create: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
      groupBy: ReturnType<typeof vi.fn>;
      createMany: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      count: ReturnType<typeof vi.fn>;
    };
    topic: {
      findMany: ReturnType<typeof vi.fn>;
      findUniqueOrThrow: ReturnType<typeof vi.fn>;
    };
    masteryEstimate: {
      upsert: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      createMany: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
    masterySnapshot: {
      create: ReturnType<typeof vi.fn>;
      createMany: ReturnType<typeof vi.fn>;
    };
    diagnosticResult: {
      findUnique: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      count: ReturnType<typeof vi.fn>;
    };
    mockExamItem: {
      findMany: ReturnType<typeof vi.fn>;
    };
    simulationExamItem: {
      findMany: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
      count: ReturnType<typeof vi.fn>;
    };
    simulationExam: {
      findMany: ReturnType<typeof vi.fn>;
    };
    $executeRaw: ReturnType<typeof vi.fn>;
    $transaction: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    prisma = {
      practiceSession: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        count: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
      },
      question: {
        findMany: vi.fn(),
        count: vi.fn(),
      },
      questionResponse: {
        create: vi.fn(),
        findFirst: vi.fn().mockResolvedValue(null),
        groupBy: vi.fn().mockResolvedValue([]),
        createMany: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
      },
      topic: {
        findMany: vi.fn(),
        findUniqueOrThrow: vi.fn(),
      },
      masteryEstimate: {
        upsert: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
        createMany: vi.fn(),
        update: vi.fn(),
      },
      masterySnapshot: {
        create: vi.fn(),
        createMany: vi.fn(),
      },
      diagnosticResult: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn(),
        count: vi.fn().mockResolvedValue(0),
      },
      mockExamItem: { findMany: vi.fn().mockResolvedValue([]) },
      simulationExamItem: {
        findMany: vi.fn().mockResolvedValue([]),
        findFirst: vi.fn().mockResolvedValue(null),
        count: vi.fn().mockResolvedValue(0),
      },
      simulationExam: { findMany: vi.fn().mockResolvedValue([]) },
      $executeRaw: vi.fn(),
      // Interactive transactions run against the same mocked client — every model method above
      // is reachable through `tx` exactly as it is through `prisma`.
      $transaction: vi.fn((callback: (tx: typeof prisma) => unknown) => callback(prisma)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [ProgressSyncService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<ProgressSyncService>(ProgressSyncService);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // "Now" is a fixed instant well inside a Manila calendar day so tests aren't sensitive to
  // exactly when they run. 2026-09-10 12:00 UTC = 2026-09-10 20:00 in Asia/Manila (Thursday).
  const NOW = new Date('2026-09-10T12:00:00Z');

  function completedAt(dateOnly: string): { completedAt: Date } {
    // Midday UTC keeps every fixture squarely inside its intended Manila calendar day.
    return { completedAt: new Date(`${dateOnly}T12:00:00Z`) };
  }

  describe('getStudyActivitySummary', () => {
    it('reports no data when the student has never completed a session', async () => {
      vi.useFakeTimers().setSystemTime(NOW);
      prisma.practiceSession.findMany.mockResolvedValue([]);
      prisma.practiceSession.count.mockResolvedValue(0);

      const summary = await service.getStudyActivitySummary('user_1');

      expect(summary.hasData).toBe(false);
      expect(summary.currentStreakDays).toBe(0);
      expect(summary.activeDaysThisWeek).toBe(0);
      expect(summary.completedSessionCount).toBe(0);
      expect(summary.heatmap).toHaveLength(7);
      expect(summary.heatmap.every((week) => week.every((cell) => cell === 0))).toBe(true);
    });

    it('counts a streak of 1 when only today has a completed session', async () => {
      vi.useFakeTimers().setSystemTime(NOW);
      prisma.practiceSession.findMany.mockResolvedValue([completedAt('2026-09-10')]);
      prisma.practiceSession.count.mockResolvedValue(1);

      const summary = await service.getStudyActivitySummary('user_1');

      expect(summary.currentStreakDays).toBe(1);
      expect(summary.hasData).toBe(true);
    });

    it('counts consecutive days including today, and stops at a gap', async () => {
      vi.useFakeTimers().setSystemTime(NOW);
      prisma.practiceSession.findMany.mockResolvedValue([
        completedAt('2026-09-10'),
        completedAt('2026-09-09'),
        completedAt('2026-09-07'), // gap on 09-08
      ]);
      prisma.practiceSession.count.mockResolvedValue(3);

      const summary = await service.getStudyActivitySummary('user_1');

      expect(summary.currentStreakDays).toBe(2);
    });

    it('keeps a live streak alive when today has no session yet, but resumes from yesterday', async () => {
      vi.useFakeTimers().setSystemTime(NOW);
      prisma.practiceSession.findMany.mockResolvedValue([
        completedAt('2026-09-09'),
        completedAt('2026-09-08'),
      ]);
      prisma.practiceSession.count.mockResolvedValue(2);

      const summary = await service.getStudyActivitySummary('user_1');

      expect(summary.currentStreakDays).toBe(2);
    });

    it('resets to 0 once the last activity is more than a day stale', async () => {
      vi.useFakeTimers().setSystemTime(NOW);
      prisma.practiceSession.findMany.mockResolvedValue([completedAt('2026-09-08')]);
      prisma.practiceSession.count.mockResolvedValue(1);

      const summary = await service.getStudyActivitySummary('user_1');

      expect(summary.currentStreakDays).toBe(0);
    });

    it('caps a single day intensity at 3 even with more completed sessions that day', async () => {
      vi.useFakeTimers().setSystemTime(NOW);
      prisma.practiceSession.findMany.mockResolvedValue([
        completedAt('2026-09-10'),
        completedAt('2026-09-10'),
        completedAt('2026-09-10'),
        completedAt('2026-09-10'),
      ]);
      prisma.practiceSession.count.mockResolvedValue(4);

      const summary = await service.getStudyActivitySummary('user_1');

      const lastWeek = summary.heatmap[summary.heatmap.length - 1] ?? [];
      const todayIntensity = Math.max(...lastWeek);
      expect(todayIntensity).toBe(3);
      expect(summary.activeDaysThisWeek).toBe(1);
    });

    it('buckets a late-evening Manila session into the next UTC calendar day', async () => {
      // 2026-09-07T16:30:00Z is 2026-09-08 00:30 in Asia/Manila (UTC+8).
      vi.useFakeTimers().setSystemTime(new Date('2026-09-08T01:00:00Z'));
      prisma.practiceSession.findMany.mockResolvedValue([
        { completedAt: new Date('2026-09-07T16:30:00Z') },
      ]);
      prisma.practiceSession.count.mockResolvedValue(1);

      const summary = await service.getStudyActivitySummary('user_1');

      // "Now" (2026-09-08T01:00:00Z = 09:00 Manila) is on the same Manila calendar day as the
      // session, so the streak must be unbroken — a naive UTC bucketing would file the session
      // as 09-07 and see a gap.
      expect(summary.currentStreakDays).toBe(1);
    });
  });

  describe('completeSession', () => {
    it('marks the session submitted, scoped to its owner and to IN_PROGRESS', async () => {
      prisma.practiceSession.updateMany.mockResolvedValue({ count: 1 });

      await service.completeSession('user_1', 'session_1');

      expect(prisma.practiceSession.updateMany).toHaveBeenCalledWith({
        where: { id: 'session_1', userId: 'user_1', status: 'IN_PROGRESS' },
        data: expect.objectContaining({ status: 'SUBMITTED' }),
      });
    });

    it('throws NotFoundException instead of leaking a silent no-op when nothing matched (wrong owner, missing session, or already SUBMITTED)', async () => {
      // The IN_PROGRESS scoping in the where-clause means an already-completed session matches
      // nothing here too, so a duplicate/retried complete call can't push completedAt forward
      // and shift which calendar day the session counts toward.
      prisma.practiceSession.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.completeSession('user_1', 'not-mine')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('completeSession snapshots', () => {
    beforeEach(() => {
      // The session is not a Simulation Exam attempt, so the not-simulation lookup finds it.
      prisma.practiceSession.findFirst.mockResolvedValue({ id: 'session_1' });
    });

    it('snapshots the current estimate of every topic the session moved, once per topic', async () => {
      prisma.practiceSession.updateMany.mockResolvedValue({ count: 1 });
      prisma.questionResponse.findMany.mockResolvedValue([
        { question: { topicId: 'topic_a' } },
        { question: { topicId: 'topic_a' } },
        { question: { topicId: 'topic_b' } },
      ]);
      prisma.masteryEstimate.findMany.mockResolvedValue([
        { topicId: 'topic_a', estimate: 0.62 },
        { topicId: 'topic_b', estimate: 0.41 },
      ]);

      await service.completeSession('user_1', 'session_1');

      expect(prisma.masteryEstimate.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'user_1', topicId: { in: ['topic_a', 'topic_b'] } },
        }),
      );
      expect(prisma.masterySnapshot.createMany).toHaveBeenCalledWith({
        data: [
          expect.objectContaining({ topicId: 'topic_a', estimate: 0.62, isBaseline: false }),
          expect.objectContaining({ topicId: 'topic_b', estimate: 0.41, isBaseline: false }),
        ],
      });
    });

    it('writes no snapshot when the session recorded no mastery-counting answer', async () => {
      prisma.practiceSession.updateMany.mockResolvedValue({ count: 1 });
      prisma.questionResponse.findMany.mockResolvedValue([]);

      await service.completeSession('user_1', 'session_1');

      expect(prisma.masterySnapshot.createMany).not.toHaveBeenCalled();
    });
  });

  describe('assertPracticeSessionOpen', () => {
    const session = (overrides: Record<string, unknown>): Record<string, unknown> => ({
      id: 'session_1',
      userId: 'user_1',
      mode: 'ZEN',
      status: 'IN_PROGRESS',
      ...overrides,
    });

    it('accepts an in-progress Zen session', async () => {
      prisma.practiceSession.findUnique.mockResolvedValue(session({}));

      await expect(service.assertPracticeSessionOpen('user_1', 'session_1')).resolves.toMatchObject(
        { id: 'session_1', mode: 'ZEN' },
      );
    });

    it("hides another student's session as not found", async () => {
      prisma.practiceSession.findUnique.mockResolvedValue(session({ userId: 'someone_else' }));

      await expect(service.assertPracticeSessionOpen('user_1', 'session_1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('rejects a MOCK_EXAM session', async () => {
      prisma.practiceSession.findUnique.mockResolvedValue(session({ mode: 'MOCK_EXAM' }));

      await expect(service.assertPracticeSessionOpen('user_1', 'session_1')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('assertPracticeSessionOpen (Simulation Exam time limit)', () => {
    const NOW = new Date('2026-11-25T03:00:00Z');
    const sim = (timeLimitMin: number, startedAgoSeconds: number): Record<string, unknown> => ({
      id: 'session_1',
      userId: 'user_1',
      mode: 'TARGETED',
      status: 'IN_PROGRESS',
      startedAt: new Date(NOW.getTime() - startedAgoSeconds * 1000),
      config: { simulationExamId: 'exam_1', check: 'end', timeLimitMin },
    });

    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(NOW);
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it('accepts an answer within the limit', async () => {
      prisma.practiceSession.findUnique.mockResolvedValue(sim(60, 59 * 60));

      await expect(service.assertPracticeSessionOpen('user_1', 'session_1')).resolves.toBeDefined();
    });

    it('accepts an answer inside the 30 second grace', async () => {
      prisma.practiceSession.findUnique.mockResolvedValue(sim(60, 3600 + 30));

      await expect(service.assertPracticeSessionOpen('user_1', 'session_1')).resolves.toBeDefined();
    });

    it('rejects after the grace with a clear message (409)', async () => {
      prisma.practiceSession.findUnique.mockResolvedValue(sim(60, 3600 + 31));

      await expect(service.assertPracticeSessionOpen('user_1', 'session_1')).rejects.toThrow(
        ConflictException,
      );
      await expect(service.assertPracticeSessionOpen('user_1', 'session_1')).rejects.toThrow(
        'The time limit for this attempt has passed',
      );
    });

    it('never rejects when the limit is 0', async () => {
      prisma.practiceSession.findUnique.mockResolvedValue(sim(0, 10 * 24 * 3600));

      await expect(service.assertPracticeSessionOpen('user_1', 'session_1')).resolves.toBeDefined();
    });

    it('does not apply to an ordinary Targeted session with a time limit', async () => {
      prisma.practiceSession.findUnique.mockResolvedValue({
        ...sim(60, 7200),
        config: { subtopicIds: ['t'], count: 5, timeLimitMin: 5 },
      });

      await expect(service.assertPracticeSessionOpen('user_1', 'session_1')).resolves.toBeDefined();
    });

    it('still lets completeSession submit long after expiry', async () => {
      prisma.practiceSession.updateMany.mockResolvedValue({ count: 1 });
      prisma.practiceSession.findUnique.mockResolvedValue(sim(60, 3 * 3600));
      prisma.practiceSession.findFirst.mockResolvedValue(null);
      prisma.simulationExamItem.findMany.mockResolvedValue([]);
      prisma.questionResponse.findMany.mockResolvedValue([]);

      await expect(service.completeSession('user_1', 'session_1', [])).resolves.toBeUndefined();
      expect(prisma.practiceSession.updateMany).toHaveBeenCalled();
    });

    it('stops routing new items after expiry', async () => {
      prisma.practiceSession.findUnique.mockResolvedValue(sim(60, 3600 + 31));

      await expect(
        service.routeNextItemIds({
          userId: 'user_1',
          sessionId: 'session_1',
          count: 5,
          servedItemIds: [],
          targetMastery: 0.7,
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('recordPracticeResponse', () => {
    const input = {
      userId: 'user_1',
      sessionId: 'session_1',
      questionId: 'item_1',
      topicId: 'topic_a',
      isCorrect: true,
      pointsAwarded: 5,
      maxPoints: 5,
      responsePayload: { type: 'multiple-choice', selectedOptionId: 'B' },
    };

    beforeEach(() => {
      prisma.practiceSession.findFirst.mockResolvedValue({ id: 'session_1' });
      prisma.topic.findUniqueOrThrow.mockResolvedValue({
        id: 'topic_a',
        name: 'Topic A',
        subsection: { section: { domain: { code: 'M1' } } },
      });
    });

    it('stores the graded answer and recomputes the topic with the learning transition', async () => {
      prisma.questionResponse.findMany.mockResolvedValue([
        {
          isCorrect: false,
          question: { topicId: 'topic_a', type: 'MULTIPLE_CHOICE' },
          session: { mode: 'TARGETED' },
        },
        {
          isCorrect: true,
          question: { topicId: 'topic_a', type: 'MULTIPLE_CHOICE' },
          session: { mode: 'ZEN' },
        },
      ]);

      const result = await service.recordPracticeResponse(input);

      expect(prisma.questionResponse.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          questionId: 'item_1',
          isCorrect: true,
          pointsAwarded: 5,
          maxPoints: 5,
          responsePayload: input.responsePayload,
        }),
      });
      expect(prisma.$executeRaw).toHaveBeenCalled();
      // Two learning-mode hits in a row (TARGETED counts, same as ZEN) — matches bkt.util.
      const afterFirst = bktUpdate(BKT_PRIOR_L0, {
        isCorrect: false,
        guess: BKT_GUESS,
        isLearningOpportunity: true,
      });
      const expected = bktUpdate(afterFirst, {
        isCorrect: true,
        guess: BKT_GUESS,
        isLearningOpportunity: true,
      });
      expect(result).toMatchObject({
        topicId: 'topic_a',
        domainCode: 'M1',
        observationCount: 2,
      });
      expect(result!.estimate).toBeCloseTo(expected, 10);
      expect(prisma.masteryEstimate.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          update: expect.objectContaining({ estimate: expected, observationCount: 2 }),
        }),
      );
    });

    it('records but never moves mastery for an ungraded response', async () => {
      const ungraded = await service.recordPracticeResponse({ ...input, isCorrect: null });

      expect(ungraded).toBeNull();
      expect(prisma.questionResponse.create).toHaveBeenCalledTimes(1);
      expect(prisma.masteryEstimate.upsert).not.toHaveBeenCalled();
      // Only the per-(session, item) response lock — never the per-topic mastery lock.
      expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    });

    it('refuses a second answer to the same item in one session', async () => {
      prisma.questionResponse.findFirst.mockResolvedValue({ id: 'existing' });

      await expect(service.recordPracticeResponse(input)).rejects.toThrow(ConflictException);
      expect(prisma.questionResponse.create).not.toHaveBeenCalled();
    });

    it('rejects when the session was completed while the answer was being graded', async () => {
      prisma.practiceSession.findFirst.mockResolvedValue(null);

      await expect(service.recordPracticeResponse(input)).rejects.toThrow(BadRequestException);
      expect(prisma.questionResponse.create).not.toHaveBeenCalled();
    });

    it("starts the recompute from the topic's domain pre-assessment prior", async () => {
      prisma.diagnosticResult.findUnique.mockResolvedValue({
        domainScores: [{ code: 'M1', earned: 15, possible: 25 }],
      });
      prisma.topic.findMany.mockResolvedValue([
        { id: 'topic_a', subsection: { section: { domain: { code: 'M1' } } } },
      ]);
      prisma.questionResponse.findMany.mockResolvedValue([
        {
          isCorrect: true,
          question: { topicId: 'topic_a', type: 'MULTIPLE_CHOICE' },
          session: { mode: 'ZEN' },
        },
      ]);

      const result = await service.recordPracticeResponse(input);

      // M1's scaled prior: (15/25) * 0.25 = 0.15 (the raw ratio was 0.6).
      const expected = bktUpdate(0.15, {
        isCorrect: true,
        guess: BKT_GUESS,
        isLearningOpportunity: true,
      });
      expect(result!.estimate).toBeCloseTo(expected, 10);
    });
  });

  describe('getPracticeOnlyMasteryEstimates', () => {
    it('queries only Zen/Targeted responses, excluding Mock Exam', async () => {
      prisma.questionResponse.findMany.mockResolvedValue([
        {
          isCorrect: true,
          question: { topicId: 'topic_a', type: 'MULTIPLE_CHOICE' },
          session: { mode: 'ZEN' },
        },
      ]);

      const result = await service.getPracticeOnlyMasteryEstimates('user_1', ['topic_a']);

      expect(prisma.questionResponse.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            session: { ...NOT_SIMULATION_SESSION, mode: { in: ['ZEN', 'TARGETED'] } },
          }),
        }),
      );
      const expected = bktUpdate(BKT_PRIOR_L0, {
        isCorrect: true,
        guess: BKT_GUESS,
        isLearningOpportunity: true,
      });
      expect(result.get('topic_a')).toBeCloseTo(expected, 10);
    });

    it('returns an empty map for an empty topic list, with no query at all', async () => {
      const result = await service.getPracticeOnlyMasteryEstimates('user_1', []);

      expect(result.size).toBe(0);
      expect(prisma.questionResponse.findMany).not.toHaveBeenCalled();
    });
  });

  describe('getRecentSessions', () => {
    it('tallies answered/graded/correct per session; a Mock Exam counts its report’s answers', async () => {
      prisma.practiceSession.findMany.mockResolvedValueOnce([
        {
          id: 's1',
          mode: 'ZEN',
          completedAt: new Date('2026-10-09T00:00:00Z'),
          startedAt: new Date('2026-10-09T00:00:00Z'),
          servedItemIds: [],
          mockExamReport: null,
        },
        {
          id: 'm1',
          mode: 'MOCK_EXAM',
          completedAt: new Date('2026-10-08T00:00:00Z'),
          startedAt: new Date('2026-10-08T00:00:00Z'),
          servedItemIds: [],
          mockExamReport: { projectedScore: 455, answeredCount: 70 },
        },
      ]);
      prisma.questionResponse.groupBy.mockResolvedValueOnce([
        { sessionId: 's1', isCorrect: true, _count: { _all: 3 } },
        { sessionId: 's1', isCorrect: false, _count: { _all: 1 } },
        { sessionId: 's1', isCorrect: null, _count: { _all: 2 } },
        { sessionId: 'm1', isCorrect: true, _count: { _all: 40 } },
      ]);

      const sessions = await service.getRecentSessions('user_1', 5);

      expect(sessions[0]).toMatchObject({ id: 's1', answered: 6, graded: 4, correct: 3 });
      expect(sessions[1]).toMatchObject({ id: 'm1', answered: 70, projectedScore: 455 });
      expect(prisma.practiceSession.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ userId: 'user_1', status: 'SUBMITTED' }),
          take: 5,
        }),
      );
    });

    it('numbers a practicalOnly TARGETED session among practical sessions and flags it', async () => {
      prisma.practiceSession.findMany.mockResolvedValueOnce([
        {
          id: 'p1',
          mode: 'TARGETED',
          completedAt: new Date('2026-10-09T00:00:00Z'),
          startedAt: new Date('2026-10-09T00:00:00Z'),
          config: { subtopicIds: [], practicalOnly: true },
          servedItemIds: [],
          mockExamReport: null,
        },
      ]);
      prisma.practiceSession.count.mockResolvedValueOnce(2);

      const [session] = await service.getRecentSessions('user_1', 5);

      expect(session).toMatchObject({ id: 'p1', practicalOnly: true, sessionNumber: 2 });
      expect(prisma.practiceSession.count).toHaveBeenCalledWith({
        where: expect.objectContaining({
          mode: 'TARGETED',
          config: { path: ['practicalOnly'], equals: true },
        }),
      });
    });

    it("counts a viewed-but-skipped item's full points toward possible, 0 toward earned", async () => {
      prisma.practiceSession.findMany.mockResolvedValueOnce([
        {
          id: 's1',
          mode: 'ZEN',
          completedAt: new Date('2026-10-09T00:00:00Z'),
          startedAt: new Date('2026-10-09T00:00:00Z'),
          // 'skipped_item' was served and opened (so it's finalized into servedItemIds by
          // completeSession) but never answered — no QuestionResponse row for it.
          servedItemIds: ['answered_item', 'skipped_item'],
          mockExamReport: null,
        },
      ]);
      prisma.questionResponse.groupBy.mockResolvedValueOnce([
        { sessionId: 's1', isCorrect: true, _count: { _all: 1 } },
      ]);
      prisma.questionResponse.findMany.mockResolvedValueOnce([
        { sessionId: 's1', questionId: 'answered_item', pointsAwarded: 5, maxPoints: 5 },
      ]);
      prisma.question.findMany.mockResolvedValueOnce([
        { id: 'skipped_item', type: 'MULTIPLE_CHOICE', criticalThinkingScore: null },
      ]);

      const [session] = await service.getRecentSessions('user_1', 5);

      expect(session).toMatchObject({ points: { earned: 5, possible: 10 } });
      expect(prisma.question.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: { in: ['skipped_item'] } } }),
      );
    });

    it("drops an ungraded response's maxPoints from possible, same rule as the Results page total", async () => {
      prisma.practiceSession.findMany.mockResolvedValueOnce([
        {
          id: 's1',
          mode: 'ZEN',
          completedAt: new Date('2026-10-09T00:00:00Z'),
          startedAt: new Date('2026-10-09T00:00:00Z'),
          servedItemIds: ['graded_item', 'ungraded_item'],
          mockExamReport: null,
        },
      ]);
      prisma.questionResponse.groupBy.mockResolvedValueOnce([
        { sessionId: 's1', isCorrect: true, _count: { _all: 1 } },
        { sessionId: 's1', isCorrect: null, _count: { _all: 1 } },
      ]);
      prisma.questionResponse.findMany.mockResolvedValueOnce([
        {
          sessionId: 's1',
          questionId: 'graded_item',
          isCorrect: true,
          pointsAwarded: 5,
          maxPoints: 5,
        },
        // The AI rubric call itself failed (Description/Critical Thinking only) — `isCorrect`
        // and `pointsAwarded` are both null, same as `GradingService.ungraded`.
        {
          sessionId: 's1',
          questionId: 'ungraded_item',
          isCorrect: null,
          pointsAwarded: null,
          maxPoints: 30,
        },
      ]);

      const [session] = await service.getRecentSessions('user_1', 5);

      expect(session).toMatchObject({ points: { earned: 5, possible: 5 } });
    });
  });

  describe('Simulation Exam isolation', () => {
    const simConfig = { subtopicIds: [], simulationExamId: 'exam_1' };
    const input = {
      userId: 'user_1',
      sessionId: 'session_1',
      questionId: 'item_1',
      topicId: 'topic_a',
      isCorrect: true,
      pointsAwarded: 5,
      maxPoints: 5,
      responsePayload: { type: 'multiple-choice', selectedOptionId: 'B' },
    };

    it('isSimulationConfig only accepts a string simulationExamId', () => {
      expect(isSimulationConfig(simConfig)).toBe(true);
      expect(isSimulationConfig({ practicalOnly: true })).toBe(false);
      expect(isSimulationConfig({ simulationExamId: 3 })).toBe(false);
      expect(isSimulationConfig(null)).toBe(false);
      expect(isSimulationConfig(undefined)).toBe(false);
    });

    it('records a simulation answer but never touches mastery and returns null', async () => {
      prisma.practiceSession.findFirst.mockResolvedValue({ id: 'session_1', config: simConfig });

      const result = await service.recordPracticeResponse(input);

      expect(result).toBeNull();
      expect(prisma.questionResponse.create).toHaveBeenCalledTimes(1);
      expect(prisma.masteryEstimate.upsert).not.toHaveBeenCalled();
      expect(prisma.questionResponse.findMany).not.toHaveBeenCalled();
      // Only the per-(session, item) response lock, never the per-topic mastery lock.
      expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    });

    it('still updates mastery for a normal TARGETED session and a ZEN session (null config)', async () => {
      prisma.topic.findUniqueOrThrow.mockResolvedValue({
        id: 'topic_a',
        name: 'Topic A',
        subsection: { section: { domain: { code: 'M1' } } },
      });
      for (const config of [{ subtopicIds: ['s1'], practicalOnly: false }, null]) {
        prisma.masteryEstimate.upsert.mockClear();
        prisma.practiceSession.findFirst.mockResolvedValue({ id: 'session_1', config });
        prisma.questionResponse.findMany.mockResolvedValue([
          {
            isCorrect: true,
            question: { topicId: 'topic_a', type: 'MULTIPLE_CHOICE' },
            session: { mode: 'TARGETED' },
          },
        ]);

        const result = await service.recordPracticeResponse(input);

        expect(result).toMatchObject({ topicId: 'topic_a', observationCount: 1 });
        expect(prisma.masteryEstimate.upsert).toHaveBeenCalledTimes(1);
      }
    });

    it('completeSession writes no snapshots for a simulation session, but still completes it', async () => {
      prisma.practiceSession.updateMany.mockResolvedValue({ count: 1 });
      prisma.practiceSession.findFirst.mockResolvedValue(null); // the not-simulation lookup misses
      prisma.questionResponse.findMany.mockResolvedValue([{ questionId: 'item_1' }]);

      await service.completeSession('user_1', 'session_1');

      expect(prisma.practiceSession.updateMany).toHaveBeenCalledTimes(1);
      expect(prisma.practiceSession.findFirst).toHaveBeenCalledWith({
        where: { id: 'session_1', ...NOT_SIMULATION_SESSION },
        select: { id: true },
      });
      expect(prisma.masteryEstimate.findMany).not.toHaveBeenCalled();
      expect(prisma.masterySnapshot.createMany).not.toHaveBeenCalled();
    });

    it('the Mock Exam recompute reads observations only from non-simulation sessions', async () => {
      prisma.practiceSession.updateMany.mockResolvedValue({ count: 1 });
      prisma.questionResponse.findMany.mockResolvedValue([]);

      await service.recordMockExamResponses({
        userId: 'user_1',
        sessionId: 'mock_1',
        scorePercent: 50,
        responses: [
          {
            questionId: 'item_1',
            topicId: 'topic_a',
            isCorrect: true,
            responsePayload: {},
            pointsAwarded: 5,
            maxPoints: 5,
          },
        ],
      } as never);

      expect(prisma.questionResponse.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ session: NOT_SIMULATION_SESSION }),
        }),
      );
    });

    it('the practice-only mastery read keeps both the mode filter and the simulation exclusion', async () => {
      prisma.questionResponse.findMany.mockResolvedValue([]);

      await service.getPracticeOnlyMasteryEstimates('user_1', ['topic_a']);

      expect(prisma.questionResponse.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            session: { ...NOT_SIMULATION_SESSION, mode: { in: ['ZEN', 'TARGETED'] } },
          }),
        }),
      );
    });

    it('the answer-stats and topics-completed-today reads exclude simulation sessions', async () => {
      prisma.questionResponse.count.mockResolvedValue(0);
      prisma.questionResponse.findMany.mockResolvedValue([]);

      await service.getAnswerStatsSince('user_1', new Date('2026-09-01T00:00:00Z'));
      await service.getTopicsCompletedToday('user_1', ['topic_a'], NOW);

      expect(prisma.questionResponse.count).toHaveBeenCalledTimes(3);
      for (const call of prisma.questionResponse.count.mock.calls) {
        expect(call[0].where.session).toEqual(NOT_SIMULATION_SESSION);
      }
      expect(prisma.questionResponse.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ session: NOT_SIMULATION_SESSION }),
        }),
      );
    });

    it('a completed simulation session still counts as study activity and shows in recent sessions', async () => {
      vi.useFakeTimers().setSystemTime(NOW);
      prisma.practiceSession.findMany.mockResolvedValue([completedAt('2026-09-10')]);
      prisma.practiceSession.count.mockResolvedValue(1);

      const summary = await service.getStudyActivitySummary('user_1');

      expect(summary.currentStreakDays).toBe(1);
      expect(summary.hasData).toBe(true);
      // Neither activity query narrows by config, so the simulation session is included.
      for (const call of [
        ...prisma.practiceSession.findMany.mock.calls,
        ...prisma.practiceSession.count.mock.calls,
      ]) {
        expect(JSON.stringify(call[0].where)).not.toContain('simulationExamId');
      }

      prisma.practiceSession.findMany.mockReset();
      prisma.practiceSession.findMany.mockResolvedValueOnce([
        {
          id: 'sim1',
          mode: 'TARGETED',
          config: simConfig,
          completedAt: new Date('2026-09-10T00:00:00Z'),
          startedAt: new Date('2026-09-10T00:00:00Z'),
          servedItemIds: [],
          mockExamReport: null,
        },
      ]);
      const sessions = await service.getRecentSessions('user_1', 5);
      expect(sessions.map((session) => session.id)).toEqual(['sim1']);
    });
  });

  describe('getPlatformActivity', () => {
    it('aggregates across all students, bucketing this week’s sessions Monday-first', async () => {
      const weekStart = new Date('2026-10-11T16:00:00Z'); // Mon 12 Oct, 00:00 Manila
      const at = (days: number, hours = 1): Date =>
        new Date(weekStart.getTime() + (days * 24 + hours) * 60 * 60 * 1000);
      prisma.practiceSession.findMany
        .mockResolvedValueOnce([
          { userId: 'u1', startedAt: at(0) },
          { userId: 'u1', startedAt: at(0, 5) },
          { userId: 'u2', startedAt: at(2) },
          { userId: 'u3', startedAt: at(6, 23) },
        ])
        .mockResolvedValueOnce([{ userId: 'u1' }, { userId: 'u2' }]);
      prisma.practiceSession.count.mockResolvedValueOnce(9).mockResolvedValueOnce(1);
      prisma.masteryEstimate.findMany.mockResolvedValueOnce([{ userId: 'u1' }]);

      const activity = await service.getPlatformActivity(weekStart);

      expect(activity).toEqual({
        activeStudentsThisWeek: 3,
        sessionsByDay: [2, 0, 1, 0, 0, 0, 1],
        completedSessions: 9,
        studentsWithCompletedSessions: 2,
        studentsWithMastery: 1,
        mockExamsSubmittedThisWeek: 1,
      });
    });
  });

  describe('getAnsweredItemCountsByTopic', () => {
    it('counts distinct answered items per topic', async () => {
      prisma.questionResponse.findMany.mockResolvedValue([
        { question: { topicId: 'topic_a' } },
        { question: { topicId: 'topic_a' } },
        { question: { topicId: 'topic_b' } },
      ]);

      const counts = await service.getAnsweredItemCountsByTopic('user_1');

      expect(prisma.questionResponse.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'user_1', session: NOT_SIMULATION_SESSION },
          distinct: ['questionId'],
        }),
      );
      expect([...counts]).toEqual([
        ['topic_a', 2],
        ['topic_b', 1],
      ]);
    });
  });

  describe('startSession', () => {
    beforeEach(() => {
      prisma.practiceSession.updateMany.mockResolvedValue({ count: 0 });
      prisma.practiceSession.create.mockResolvedValue({
        id: 'session_new',
        startedAt: new Date(),
      });
    });

    const targetedConfig = {
      domain: 'M1',
      subtopicIds: ['topic_1', 'topic_2'],
      types: [] as never[],
      count: 10,
      timeLimitMin: 0 as const,
      check: 'each' as const,
    };

    it('rejects a config on a non-TARGETED mode instead of silently storing it', async () => {
      await expect(service.startSession('user_1', 'ZEN' as never, targetedConfig)).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.practiceSession.create).not.toHaveBeenCalled();
    });

    it('rejects a TARGETED session with no config — it has nothing to route from', async () => {
      await expect(service.startSession('user_1', 'TARGETED' as never)).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.practiceSession.create).not.toHaveBeenCalled();
    });

    it('stores the config on a TARGETED session', async () => {
      await service.startSession('user_1', 'TARGETED' as never, targetedConfig);

      expect(prisma.practiceSession.create).toHaveBeenCalledWith({
        data: { userId: 'user_1', mode: 'TARGETED', config: targetedConfig },
      });
    });

    it('with practicalOnly and zero published practical questions throws BadRequest', async () => {
      prisma.question.count.mockResolvedValue(0);

      await expect(
        service.startSession('user_1', 'TARGETED' as never, {
          ...targetedConfig,
          subtopicIds: [],
          practicalOnly: true,
        }),
      ).rejects.toThrow(new BadRequestException('No practical questions are available yet'));
      expect(prisma.question.count).toHaveBeenCalledWith({
        where: expect.objectContaining({ practicalKind: { not: null } }),
      });
      expect(prisma.practiceSession.create).not.toHaveBeenCalled();
    });

    it('with practicalOnly and a published practical pool creates the session', async () => {
      prisma.question.count.mockResolvedValue(3);
      const config = { ...targetedConfig, subtopicIds: [], practicalOnly: true };

      await service.startSession('user_1', 'TARGETED' as never, config);

      expect(prisma.practiceSession.create).toHaveBeenCalledWith({
        data: { userId: 'user_1', mode: 'TARGETED', config },
      });
    });

    it('creates a bare session for ZEN with no config', async () => {
      await service.startSession('user_1', 'ZEN' as never);

      expect(prisma.practiceSession.create).toHaveBeenCalledWith({
        data: { userId: 'user_1', mode: 'ZEN', config: undefined },
      });
    });
  });

  describe('Simulation Exam paper (fixed-paper routing and per-paper points)', () => {
    const EXAM = '0192e7a0-0000-7000-8000-000000000001';
    const simConfig = {
      domain: '',
      subtopicIds: [] as string[],
      types: [] as never[],
      count: 999,
      timeLimitMin: 120 as const,
      check: 'end' as const,
      simulationExamId: EXAM,
    };
    // Paper order is deliberately not the order the questions were created in.
    const paper = [
      { questionId: 'qa', position: 1, points: 20, displayNumber: 1, partNumber: null },
      { questionId: 'qb', position: 2, points: 50, displayNumber: 2, partNumber: 1 },
      { questionId: 'qc', position: 3, points: 30, displayNumber: 2, partNumber: 2 },
    ];
    const simSession = {
      id: 'session_1',
      userId: 'user_1',
      mode: 'TARGETED',
      status: 'IN_PROGRESS',
      startedAt: new Date('2026-11-25T01:00:00Z'),
      servedItemIds: [] as string[],
      config: simConfig,
    };

    // simSession.startedAt is a fixed date with a 120-minute limit, so pin "now" one hour into
    // the attempt; otherwise these tests only pass while the real clock is inside the limit.
    // (The file-level afterEach restores real timers.)
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-25T02:00:00Z') });
    });

    describe('startSession', () => {
      beforeEach(() => {
        prisma.practiceSession.create.mockResolvedValue({
          id: 'session_new',
          startedAt: new Date(),
        });
        // A complete paper: every slot is published unless a test says otherwise.
        prisma.simulationExamItem.count.mockResolvedValue(paper.length);
      });

      it('400s when some paper slot is not published yet (half-published paper)', async () => {
        prisma.simulationExamItem.findMany.mockResolvedValue(paper.slice(0, 2));

        await expect(
          service.startSession('user_1', 'TARGETED' as never, simConfig),
        ).rejects.toThrow(new BadRequestException('No simulation exam is available yet'));
        expect(prisma.practiceSession.create).not.toHaveBeenCalled();
      });

      it('400s when the exam id is unknown or has no published item', async () => {
        prisma.simulationExamItem.findMany.mockResolvedValue([]);

        await expect(
          service.startSession('user_1', 'TARGETED' as never, simConfig),
        ).rejects.toThrow(new BadRequestException('No simulation exam is available yet'));
        expect(prisma.practiceSession.create).not.toHaveBeenCalled();
      });

      it('only counts published paper items, in position order', async () => {
        prisma.simulationExamItem.findMany.mockResolvedValue(paper);

        await service.startSession('user_1', 'TARGETED' as never, simConfig);

        expect(prisma.simulationExamItem.findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: { examId: EXAM, question: { questionItem: { isNot: null } } },
            orderBy: { position: 'asc' },
            select: expect.objectContaining({ displayNumber: true, partNumber: true }),
          }),
        );
      });

      it('forces config.count to the paper length', async () => {
        prisma.simulationExamItem.findMany.mockResolvedValue(paper);

        prisma.practiceSession.findFirst.mockResolvedValue(null);
        await service.startSession('user_1', 'TARGETED' as never, simConfig);

        expect(prisma.practiceSession.create).toHaveBeenCalledWith({
          data: {
            userId: 'user_1',
            mode: 'TARGETED',
            config: { ...simConfig, count: 3 },
          },
        });
      });

      it('stores a canonical config, dropping anything the client padded in', async () => {
        prisma.simulationExamItem.findMany.mockResolvedValue(paper);

        await service.startSession('user_1', 'TARGETED' as never, {
          ...simConfig,
          domain: 'M9',
          subtopicIds: 'x' as never,
          types: [{ big: 'nested' }] as never,
        });

        expect(prisma.practiceSession.create).toHaveBeenCalledWith({
          data: {
            userId: 'user_1',
            mode: 'TARGETED',
            config: {
              domain: '',
              subtopicIds: [],
              types: [],
              count: 3,
              timeLimitMin: 120,
              check: 'end',
              simulationExamId: EXAM,
            },
          },
        });
      });

      it('takes a per-student lock and 409s when a simulation attempt is already open', async () => {
        prisma.simulationExamItem.findMany.mockResolvedValue(paper);
        prisma.practiceSession.findFirst.mockResolvedValue({ id: 'open_1' });

        await expect(
          service.startSession('user_1', 'TARGETED' as never, simConfig),
        ).rejects.toThrow(
          new ConflictException('You already have a simulation attempt in progress'),
        );
        expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
        expect(prisma.practiceSession.findFirst).toHaveBeenCalledWith(
          expect.objectContaining({
            where: expect.objectContaining({
              userId: 'user_1',
              mode: 'TARGETED',
              status: 'IN_PROGRESS',
              config: { path: ['simulationExamId'], not: Prisma.DbNull },
            }),
          }),
        );
        expect(prisma.practiceSession.create).not.toHaveBeenCalled();
      });

      it('rejects simulationExamId on a non-TARGETED mode', async () => {
        await expect(service.startSession('user_1', 'ZEN' as never, simConfig)).rejects.toThrow(
          BadRequestException,
        );
        expect(prisma.simulationExamItem.findMany).not.toHaveBeenCalled();
      });

      it('rejects a simulation exam that is also a practical-only run', async () => {
        await expect(
          service.startSession('user_1', 'TARGETED' as never, {
            ...simConfig,
            practicalOnly: true,
          }),
        ).rejects.toThrow(BadRequestException);
      });
    });

    describe('routeNextItemIds', () => {
      const route = (servedItemIds: string[], count = 5) =>
        service.routeNextItemIds({
          userId: 'user_1',
          sessionId: 'session_1',
          count,
          servedItemIds,
          targetMastery: 0.75,
        });

      beforeEach(() => {
        prisma.practiceSession.findUnique.mockResolvedValue(simSession);
        prisma.simulationExamItem.findMany.mockResolvedValue(paper);
        prisma.questionResponse.findMany.mockResolvedValue([]);
      });

      it('serves the paper in position order and never touches the pool query', async () => {
        const result = await route([], 2);

        expect(result.itemIds).toEqual(['qa', 'qb']);
        expect(result.exhausted).toBe(false);
        expect(prisma.question.findMany).not.toHaveBeenCalled();
      });

      it('returns the paper points for the caller', async () => {
        const result = await route([], 3);

        expect(result.paperPoints).toEqual({ qa: 20, qb: 50, qc: 30 });
      });

      it('returns the original question number and part of every paper slot', async () => {
        const result = await route([], 3);

        expect(result.paperSlots).toEqual({
          qa: { displayNumber: 1, partNumber: null },
          qb: { displayNumber: 2, partNumber: 1 },
          qc: { displayNumber: 2, partNumber: 2 },
        });
      });

      it('skips items already answered or already served, keeping paper order', async () => {
        prisma.questionResponse.findMany.mockResolvedValue([{ questionId: 'qa' }]);

        const result = await route(['qb'], 5);

        expect(result.itemIds).toEqual(['qc']);
        expect(result.exhausted).toBe(true);
      });

      it('is exhausted when the paper has fewer published items than asked (half-imported paper)', async () => {
        prisma.simulationExamItem.findMany.mockResolvedValue(paper.slice(0, 2));

        const result = await route([], 5);

        expect(result).toMatchObject({ itemIds: ['qa', 'qb'], exhausted: true });
      });

      it('is not exhausted when the batch exactly empties the paper', async () => {
        const result = await route(['qa', 'qb'], 1);

        expect(result).toMatchObject({ itemIds: ['qc'], exhausted: false });
      });
    });

    describe('getPaperPoints', () => {
      it('is null for a non-simulation session when the question is not on any paper', async () => {
        prisma.simulationExamItem.findFirst.mockResolvedValue(null);

        await expect(service.getPaperPoints(null, 'qa')).resolves.toBeNull();
        await expect(service.getPaperPoints({ practicalOnly: true }, 'qa')).resolves.toBeNull();
        expect(prisma.simulationExamItem.findFirst).toHaveBeenCalledWith({
          where: { questionId: 'qa' },
          select: { id: true },
        });
      });

      it('rejects a simulation paper question inside a non-simulation session', async () => {
        prisma.simulationExamItem.findFirst.mockResolvedValue({ id: 'slot_1' });

        await expect(service.getPaperPoints(null, 'qa')).rejects.toThrow(
          'This question is only available inside the TOPCIT Simulation Exam',
        );
        await expect(service.getPaperPoints({ domain: 'M1' }, 'qa')).rejects.toThrow(
          BadRequestException,
        );
      });

      it('returns the paper points for the question', async () => {
        prisma.simulationExamItem.findFirst.mockResolvedValue({ points: 50 });

        await expect(service.getPaperPoints(simConfig, 'qb')).resolves.toBe(50);
        expect(prisma.simulationExamItem.findFirst).toHaveBeenCalledWith({
          where: { examId: EXAM, questionId: 'qb' },
          select: { points: true },
        });
      });

      it('rejects a question that is not on the paper', async () => {
        await expect(service.getPaperPoints(simConfig, 'other')).rejects.toThrow(
          BadRequestException,
        );
      });
    });

    describe('completeSession', () => {
      it('counts every paper item as served so unopened questions still reach Results', async () => {
        prisma.practiceSession.updateMany.mockResolvedValue({ count: 1 });
        prisma.practiceSession.findUnique.mockResolvedValue({ config: simConfig });
        prisma.practiceSession.findFirst.mockResolvedValue(null); // simulation: no snapshots
        prisma.simulationExamItem.findMany.mockResolvedValue(paper);
        prisma.questionResponse.findMany.mockResolvedValue([{ questionId: 'qb' }]);

        await service.completeSession('user_1', 'session_1', ['qb']);

        expect(prisma.practiceSession.update).toHaveBeenCalledWith({
          where: { id: 'session_1' },
          data: { servedItemIds: ['qa', 'qb', 'qc'] },
        });
      });

      it('still trims a non-simulation session to viewed and answered items', async () => {
        prisma.practiceSession.updateMany.mockResolvedValue({ count: 1 });
        prisma.practiceSession.findUnique.mockResolvedValue({ config: null });
        prisma.practiceSession.findFirst.mockResolvedValue({ id: 'session_1' });
        prisma.questionResponse.findMany.mockResolvedValue([]);

        await service.completeSession('user_1', 'session_1', ['x']);

        expect(prisma.simulationExamItem.findMany).not.toHaveBeenCalled();
        expect(prisma.practiceSession.update).toHaveBeenCalledWith({
          where: { id: 'session_1' },
          data: { servedItemIds: ['x'] },
        });
      });
    });

    describe('getSessionResponseDetails', () => {
      const question = (text: string) => ({
        type: 'MULTIPLE_CHOICE',
        criticalThinkingScore: null,
        practicalKind: null,
        questionText: text,
        aiExplanationText: '',
        mcqOption: { options: ['a', 'b'], correctAnswer: ['a'] },
        modelAnswer: null,
        topic: {
          id: 'topic_1',
          name: 'Topic',
          subsection: { section: { domain: { code: 'M1', name: 'Domain' } } },
        },
      });

      it('lists the whole paper in position order: answered, skipped, never opened', async () => {
        prisma.practiceSession.findUnique.mockResolvedValue(simSession);
        prisma.simulationExamItem.findMany.mockResolvedValue(paper);
        // Only qc answered; qa and qb were never opened and are absent from servedItemIds.
        prisma.questionResponse.findMany.mockResolvedValue([
          {
            questionId: 'qc',
            isCorrect: true,
            pointsAwarded: 30,
            maxPoints: 30,
            responsePayload: { value: 'a' },
            question: question('qc'),
          },
        ]);
        prisma.question.findMany.mockResolvedValue([
          { id: 'qa', ...question('qa') },
          { id: 'qb', ...question('qb') },
        ]);

        const details = await service.getSessionResponseDetails('user_1', 'session_1');

        expect(
          details.map((d) => [d.questionId, d.answered, d.pointsAwarded, d.maxPoints]),
        ).toEqual([
          ['qa', false, null, 20],
          ['qb', false, null, 50],
          ['qc', true, 30, 30],
        ]);
      });

      it("carries each row's original question number and part (skipped rows too)", async () => {
        prisma.practiceSession.findUnique.mockResolvedValue(simSession);
        prisma.simulationExamItem.findMany.mockResolvedValue(paper);
        prisma.questionResponse.findMany.mockResolvedValue([
          {
            questionId: 'qc',
            isCorrect: true,
            pointsAwarded: 30,
            maxPoints: 30,
            responsePayload: { value: 'a' },
            question: question('qc'),
          },
        ]);
        prisma.question.findMany.mockResolvedValue([
          { id: 'qa', ...question('qa') },
          { id: 'qb', ...question('qb') },
        ]);

        const details = await service.getSessionResponseDetails('user_1', 'session_1');

        expect(details.map((d) => [d.questionId, d.displayNumber, d.partNumber])).toEqual([
          ['qa', 1, null],
          ['qb', 2, 1],
          ['qc', 2, 2],
        ]);
      });
    });

    describe('getPracticeSessionSummary', () => {
      it('adds the paper total, start time and config for a simulation session', async () => {
        prisma.practiceSession.findUnique.mockResolvedValue(simSession);
        prisma.practiceSession.count.mockResolvedValue(1);
        prisma.simulationExamItem.findMany.mockResolvedValue(paper);

        const summary = await service.getPracticeSessionSummary('user_1', 'session_1');

        expect(summary).toMatchObject({
          simulationExamId: EXAM,
          paperTotalPoints: 100,
          startedAt: simSession.startedAt,
          timeLimitMin: 120,
          check: 'end',
        });
      });

      it('numbers a simulation session among simulation sessions only', async () => {
        prisma.practiceSession.findUnique.mockResolvedValue(simSession);
        prisma.practiceSession.count.mockResolvedValue(3);
        prisma.simulationExamItem.findMany.mockResolvedValue(paper);

        const summary = await service.getPracticeSessionSummary('user_1', 'session_1');

        expect(summary.sessionNumber).toBe(3);
        expect(prisma.practiceSession.count).toHaveBeenCalledWith({
          where: expect.objectContaining({
            config: { path: ['simulationExamId'], not: Prisma.DbNull },
          }),
        });
      });

      it('leaves paperTotalPoints off an ordinary session', async () => {
        prisma.practiceSession.findUnique.mockResolvedValue({
          ...simSession,
          config: { subtopicIds: ['t1'], timeLimitMin: 10, check: 'each' },
        });
        prisma.practiceSession.count.mockResolvedValue(1);

        const summary = await service.getPracticeSessionSummary('user_1', 'session_1');

        expect(summary).not.toHaveProperty('paperTotalPoints');
        expect(summary).toMatchObject({ timeLimitMin: 10, check: 'each' });
        expect(prisma.simulationExamItem.findMany).not.toHaveBeenCalled();
      });
    });

    describe('getRecentSessions', () => {
      it('counts a skipped simulation question at its paper points, not its fixed value', async () => {
        prisma.practiceSession.findMany.mockResolvedValueOnce([
          {
            id: 'sim1',
            mode: 'TARGETED',
            completedAt: new Date('2026-11-25T03:00:00Z'),
            startedAt: new Date('2026-11-25T01:00:00Z'),
            config: simConfig,
            servedItemIds: ['qa', 'qb', 'qc'],
            mockExamReport: null,
          },
        ]);
        prisma.questionResponse.findMany.mockResolvedValue([
          {
            sessionId: 'sim1',
            questionId: 'qc',
            isCorrect: true,
            pointsAwarded: 30,
            maxPoints: 30,
          },
        ]);
        prisma.question.findMany.mockResolvedValue([
          { id: 'qa', type: 'MULTIPLE_CHOICE', criticalThinkingScore: null },
          { id: 'qb', type: 'MULTIPLE_CHOICE', criticalThinkingScore: null },
        ]);
        prisma.simulationExamItem.findMany.mockResolvedValue(paper);

        const [session] = await service.getRecentSessions('user_1', 5);

        // qc answered 30/30, qa and qb skipped at their 20 and 50 (not 5 each).
        expect(session!.points).toEqual({ earned: 30, possible: 100 });
      });

      it('reports answered numbers for a simulation row: a number counts once all its parts are answered', async () => {
        const row = (): Record<string, unknown> => ({
          id: 'sim1',
          mode: 'TARGETED',
          completedAt: new Date('2026-11-25T03:00:00Z'),
          startedAt: new Date('2026-11-25T01:00:00Z'),
          config: simConfig,
          servedItemIds: ['qa', 'qb', 'qc'],
          mockExamReport: null,
        });
        const response = (questionId: string): Record<string, unknown> => ({
          sessionId: 'sim1',
          questionId,
          isCorrect: true,
          pointsAwarded: 1,
          maxPoints: 1,
        });
        prisma.simulationExamItem.findMany.mockResolvedValue(paper);
        prisma.question.findMany.mockResolvedValue([]);

        prisma.practiceSession.findMany.mockResolvedValueOnce([row()]);
        prisma.questionResponse.findMany.mockResolvedValue([response('qa'), response('qb')]);
        const [partial] = await service.getRecentSessions('user_1', 5);
        expect(partial).toMatchObject({ answeredNumberCount: 1 });

        prisma.practiceSession.findMany.mockResolvedValueOnce([row()]);
        prisma.questionResponse.findMany.mockResolvedValue([
          response('qa'),
          response('qb'),
          response('qc'),
        ]);
        const [whole] = await service.getRecentSessions('user_1', 5);
        expect(whole).toMatchObject({ answeredNumberCount: 2 });
      });
    });
  });

  describe('sweepAbandonedSessions', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    const NOW_SWEEP = new Date('2026-09-08T12:00:00Z');
    const hoursAgo = (hours: number): Date => new Date(NOW_SWEEP.getTime() - hours * 3_600_000);

    it('flips stale non-simulation, non-Mock-Exam sessions to ABANDONED', async () => {
      vi.useFakeTimers().setSystemTime(NOW_SWEEP);
      prisma.practiceSession.updateMany.mockResolvedValue({ count: 3 });
      prisma.practiceSession.findMany.mockResolvedValue([]);

      const count = await service.sweepAbandonedSessions();

      expect(count).toBe(3);
      expect(prisma.practiceSession.updateMany).toHaveBeenCalledWith({
        where: {
          status: 'IN_PROGRESS',
          startedAt: { lt: new Date('2026-09-08T06:00:00Z') },
          mode: { not: 'MOCK_EXAM' },
          ...NOT_SIMULATION_SESSION,
        },
        data: { status: 'ABANDONED' },
      });
    });

    it('returns 0 when nothing is stale', async () => {
      prisma.practiceSession.updateMany.mockResolvedValue({ count: 0 });
      prisma.practiceSession.findMany.mockResolvedValue([]);

      await expect(service.sweepAbandonedSessions()).resolves.toBe(0);
    });

    it('submits an expired timed simulation attempt and abandons only an untimed one after 14 days', async () => {
      vi.useFakeTimers().setSystemTime(NOW_SWEEP);
      prisma.practiceSession.updateMany.mockResolvedValue({ count: 0 });
      const completeSession = vi.spyOn(service, 'completeSession').mockResolvedValue();
      prisma.practiceSession.findMany.mockResolvedValue([
        {
          id: 'untimed_young',
          userId: 'u1',
          startedAt: hoursAgo(48),
          config: { simulationExamId: 'e' },
        },
        {
          id: 'untimed_old',
          userId: 'u2',
          startedAt: hoursAgo(15 * 24),
          config: { simulationExamId: 'e' },
        },
        {
          id: 'timed_expired',
          userId: 'u3',
          startedAt: hoursAgo(3),
          config: { simulationExamId: 'e', timeLimitMin: 120 },
        },
        {
          id: 'timed_running',
          userId: 'u4',
          startedAt: hoursAgo(1),
          config: { simulationExamId: 'e', timeLimitMin: 120 },
        },
      ]);

      const count = await service.sweepAbandonedSessions();

      expect(prisma.practiceSession.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: 'IN_PROGRESS',
            mode: 'TARGETED',
            config: { path: ['simulationExamId'], not: Prisma.DbNull },
          }),
        }),
      );
      expect(completeSession).toHaveBeenCalledTimes(1);
      expect(completeSession).toHaveBeenCalledWith('u3', 'timed_expired', []);
      const abandonedIds = prisma.practiceSession.updateMany.mock.calls
        .map(([args]) => args.where.id?.in as string[] | undefined)
        .find(Boolean);
      expect(abandonedIds).toEqual(['untimed_old']);
      expect(count).toBe(1); // the mocked abandon update reports 0
    });

    it('keeps sweeping when one expired attempt fails to submit', async () => {
      vi.useFakeTimers().setSystemTime(NOW_SWEEP);
      prisma.practiceSession.updateMany.mockResolvedValue({ count: 0 });
      const completeSession = vi
        .spyOn(service, 'completeSession')
        .mockRejectedValueOnce(new Error('boom'))
        .mockResolvedValueOnce();
      const timed = { simulationExamId: 'e', timeLimitMin: 60 };
      prisma.practiceSession.findMany.mockResolvedValue([
        { id: 'a', userId: 'u1', startedAt: hoursAgo(3), config: timed },
        { id: 'b', userId: 'u2', startedAt: hoursAgo(3), config: timed },
      ]);

      await expect(service.sweepAbandonedSessions()).resolves.toBe(1);
      expect(completeSession).toHaveBeenCalledTimes(2);
    });
  });

  describe('simulation resume reads', () => {
    const exam = 'exam_1';
    const sessionRow = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
      id: 'session_1',
      userId: 'user_1',
      mode: 'TARGETED',
      status: 'IN_PROGRESS',
      startedAt: new Date('2026-09-08T10:00:00Z'),
      config: { simulationExamId: exam, check: 'end', timeLimitMin: 60 },
      ...over,
    });
    const paper = [
      { questionId: 'q1', position: 1, points: 20, displayNumber: 1, partNumber: null },
      { questionId: 'q2', position: 2, points: 50, displayNumber: 2, partNumber: 1 },
    ];

    it('getOpenSimulationSession returns the newest open simulation attempt with progress', async () => {
      prisma.practiceSession.findMany.mockResolvedValue([sessionRow()]);
      prisma.simulationExamItem.findMany.mockResolvedValue(paper);
      prisma.questionResponse.findMany.mockResolvedValue([{ questionId: 'q1' }]);

      const open = await service.getOpenSimulationSession('user_1');

      expect(prisma.practiceSession.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            userId: 'user_1',
            mode: 'TARGETED',
            status: 'IN_PROGRESS',
            config: { path: ['simulationExamId'], not: Prisma.DbNull },
          }),
        }),
      );
      expect(open).toEqual({
        id: 'session_1',
        simulationExamId: exam,
        startedAt: new Date('2026-09-08T10:00:00Z'),
        timeLimitMin: 60,
        check: 'end',
        answeredCount: 1,
        totalCount: 2,
        answeredNumberCount: 1,
        partialNumberCount: 0,
        numberedQuestionCount: 2,
      });
    });

    it('getOpenSimulationSession counts numbers: a part of a split number is only partial', async () => {
      prisma.practiceSession.findMany.mockResolvedValue([sessionRow()]);
      prisma.simulationExamItem.findMany.mockResolvedValue([
        { questionId: 'q1', position: 1, points: 5, displayNumber: 1, partNumber: null },
        { questionId: 'q2', position: 2, points: 5, displayNumber: 2, partNumber: 1 },
        { questionId: 'q3', position: 3, points: 5, displayNumber: 2, partNumber: 2 },
      ]);
      prisma.questionResponse.findMany.mockResolvedValue([
        { questionId: 'q1' },
        { questionId: 'q2' },
      ]);

      const open = await service.getOpenSimulationSession('user_1');

      expect(open).toMatchObject({
        answeredCount: 2,
        totalCount: 3,
        answeredNumberCount: 1,
        partialNumberCount: 1,
        numberedQuestionCount: 2,
      });
    });

    it('getOpenSimulationSession is null when none is open', async () => {
      prisma.practiceSession.findMany.mockResolvedValue([]);
      await expect(service.getOpenSimulationSession('user_1')).resolves.toBeNull();
    });

    it('getSimulationResumeBase returns the paper order and answers for the owner', async () => {
      prisma.practiceSession.findUnique.mockResolvedValue(sessionRow());
      prisma.simulationExamItem.findMany.mockResolvedValue(paper);
      prisma.questionResponse.findMany.mockResolvedValue([
        { questionId: 'q1', responsePayload: { type: 'multiple-choice', selectedOptionId: 'B' } },
      ]);

      const base = await service.getSimulationResumeBase('user_1', 'session_1');

      expect(base.paperOrder).toEqual(['q1', 'q2']);
      expect(base.paperPoints.get('q2')).toBe(50);
      expect(base.paperSlots).toEqual([
        { questionId: 'q1', displayNumber: 1, partNumber: null },
        { questionId: 'q2', displayNumber: 2, partNumber: 1 },
      ]);
      expect(base.check).toBe('end');
      expect(base.answers).toEqual([
        { questionId: 'q1', responsePayload: { type: 'multiple-choice', selectedOptionId: 'B' } },
      ]);
      // Only the payload is read: no key, correctness or score column is selected.
      expect(prisma.questionResponse.findMany).toHaveBeenCalledWith({
        where: { sessionId: 'session_1' },
        select: { questionId: true, responsePayload: true },
      });
    });

    it.each([
      ['another student', { userId: 'other' }, NotFoundException],
      ['a non-simulation session', { config: { subtopicIds: ['t'] } }, NotFoundException],
      ['a finished session', { status: 'SUBMITTED' }, BadRequestException],
    ])('getSimulationResumeBase rejects %s', async (_label, over, error) => {
      prisma.practiceSession.findUnique.mockResolvedValue(sessionRow(over));
      await expect(service.getSimulationResumeBase('user_1', 'session_1')).rejects.toThrow(error);
    });

    it('abandonSimulationSession abandons only the owner open simulation attempt', async () => {
      prisma.practiceSession.findUnique.mockResolvedValue(sessionRow());
      prisma.practiceSession.updateMany.mockResolvedValue({ count: 1 });

      await service.abandonSimulationSession('user_1', 'session_1');

      expect(prisma.practiceSession.updateMany).toHaveBeenCalledWith({
        where: { id: 'session_1', userId: 'user_1', status: 'IN_PROGRESS' },
        data: { status: 'ABANDONED' },
      });
    });

    it.each([
      ['another student', { userId: 'other' }],
      ['a non-simulation session', { config: { subtopicIds: ['t'] } }],
    ])('abandonSimulationSession refuses %s', async (_label, over) => {
      prisma.practiceSession.findUnique.mockResolvedValue(sessionRow(over));
      await expect(service.abandonSimulationSession('user_1', 'session_1')).rejects.toThrow(
        NotFoundException,
      );
      expect(prisma.practiceSession.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('simulation-question pool exclusion', () => {
    const POOL = { questionItem: { isNot: null }, simulationExamItem: { is: null } };
    const session = {
      id: 'session_1',
      userId: 'user_1',
      mode: 'TARGETED',
      status: 'IN_PROGRESS',
      config: {
        domain: 'M1',
        subtopicIds: ['topic_1'],
        types: [] as never[],
        count: 10,
        timeLimitMin: 0,
        check: 'each',
      },
    };
    const input = {
      userId: 'user_1',
      sessionId: 'session_1',
      count: 5,
      servedItemIds: [],
      targetMastery: 0.75,
    };

    beforeEach(() => {
      prisma.questionResponse.findMany.mockResolvedValue([]);
      prisma.questionResponse.groupBy.mockResolvedValue([]);
      prisma.masteryEstimate.findMany.mockResolvedValue([]);
      prisma.practiceSession.updateMany.mockResolvedValue({ count: 0 });
      prisma.practiceSession.create.mockResolvedValue({ id: 'session_new', startedAt: new Date() });
      prisma.question.findMany.mockResolvedValue([]);
    });

    it('the practicalOnly session-start count excludes simulation questions', async () => {
      prisma.question.count.mockResolvedValue(1);
      await service.startSession(
        'user_1',
        'TARGETED' as never,
        {
          ...session.config,
          subtopicIds: [],
          practicalOnly: true,
        } as never,
      );
      expect(prisma.question.count).toHaveBeenCalledWith({
        where: { ...POOL, practicalKind: { not: null } },
      });
    });

    it('Zen routing excludes simulation questions', async () => {
      prisma.practiceSession.findUnique.mockResolvedValue({ ...session, mode: 'ZEN' });
      await service.routeNextItemIds(input);
      expect(prisma.question.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: POOL }),
      );
    });

    it('targeted routing excludes simulation questions', async () => {
      prisma.practiceSession.findUnique.mockResolvedValue(session);
      await service.routeNextItemIds(input);
      expect(prisma.question.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ ...POOL, topicId: { in: ['topic_1'] } }),
        }),
      );
    });

    it('practicalOnly targeted routing excludes simulation questions', async () => {
      prisma.practiceSession.findUnique.mockResolvedValue({
        ...session,
        config: { ...session.config, subtopicIds: [], practicalOnly: true },
      });
      await service.routeNextItemIds(input);
      expect(prisma.question.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { ...POOL, practicalKind: { not: null } } }),
      );
    });
  });

  describe('routeNextItemIds (TARGETED)', () => {
    function targetedSessionWith(count: number) {
      return {
        id: 'session_1',
        userId: 'user_1',
        mode: 'TARGETED',
        status: 'IN_PROGRESS',
        config: {
          domain: 'M1',
          subtopicIds: ['topic_1'],
          types: [] as never[],
          count,
          timeLimitMin: 0,
          check: 'each',
        },
      };
    }
    const targetedSession = targetedSessionWith(10);

    beforeEach(() => {
      prisma.practiceSession.findUnique.mockResolvedValue(targetedSession);
      prisma.questionResponse.findMany.mockResolvedValue([]);
    });

    it('scopes the pool to the config topics/types, in creation order', async () => {
      prisma.question.findMany.mockResolvedValue([{ id: 'item_1' }, { id: 'item_2' }]);

      const result = await service.routeNextItemIds({
        userId: 'user_1',
        sessionId: 'session_1',
        count: 5,
        servedItemIds: [],
        targetMastery: 0.75,
      });

      expect(prisma.question.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            questionItem: { isNot: null },
            topicId: { in: ['topic_1'] },
          }),
        }),
      );
      expect(result.itemIds).toEqual(['item_1', 'item_2']);
    });

    it('with practicalOnly returns only practical questions and ignores empty subtopicIds', async () => {
      prisma.practiceSession.findUnique.mockResolvedValue({
        ...targetedSession,
        config: {
          ...targetedSession.config,
          subtopicIds: [],
          types: ['multiple-choice'],
          practicalOnly: true,
        },
      });
      prisma.question.findMany.mockResolvedValue([{ id: 'p1' }, { id: 'p2' }]);

      const result = await service.routeNextItemIds({
        userId: 'user_1',
        sessionId: 'session_1',
        count: 5,
        servedItemIds: [],
        targetMastery: 0.75,
      });

      const where = prisma.question.findMany.mock.calls[0]![0].where;
      expect(where).toMatchObject({ questionItem: { isNot: null }, practicalKind: { not: null } });
      expect(where).not.toHaveProperty('topicId');
      expect(where).not.toHaveProperty('type');
      expect(result.itemIds).toEqual(['p1', 'p2']);
    });

    it('excludes answered and already-served items', async () => {
      prisma.questionResponse.findMany.mockResolvedValue([{ questionId: 'item_1' }]);
      prisma.question.findMany.mockResolvedValue([
        { id: 'item_1' },
        { id: 'item_2' },
        { id: 'item_3' },
      ]);

      const result = await service.routeNextItemIds({
        userId: 'user_1',
        sessionId: 'session_1',
        count: 5,
        servedItemIds: ['item_3'],
        targetMastery: 0.75,
      });

      expect(result.itemIds).toEqual(['item_2']);
    });

    it('never routes more than config.count items in total across calls', async () => {
      // config.count is 2 here; 1 already answered + 1 already served leaves 0 remaining.
      prisma.practiceSession.findUnique.mockResolvedValue(targetedSessionWith(2));
      prisma.questionResponse.findMany.mockResolvedValue([{ questionId: 'item_1' }]);
      prisma.question.findMany.mockResolvedValue([
        { id: 'item_1' },
        { id: 'item_2' },
        { id: 'item_3' },
      ]);

      const result = await service.routeNextItemIds({
        userId: 'user_1',
        sessionId: 'session_1',
        count: 5,
        servedItemIds: ['item_2'],
        targetMastery: 0.75,
      });

      expect(result.itemIds).toEqual([]);
      expect(result.exhausted).toBe(true);
    });

    it('marks exhausted once fewer than requested are left, same convention as the adaptive path', async () => {
      prisma.question.findMany.mockResolvedValue([{ id: 'item_1' }]);

      const result = await service.routeNextItemIds({
        userId: 'user_1',
        sessionId: 'session_1',
        count: 5,
        servedItemIds: [],
        targetMastery: 0.75,
      });

      expect(result.itemIds).toEqual(['item_1']);
      expect(result.exhausted).toBe(true);
    });
  });

  describe('recordPreAssessmentResult', () => {
    const input = {
      userId: 'user_1',
      version: 1,
      form: 'A',
      responses: [{ questionId: 'dx-a-m1-1', choice: 1, timeMs: 4000, earned: 3 }],
      domains: [
        { code: 'M1' as const, earned: 15, possible: 25 },
        { code: 'M2' as const, earned: 0, possible: 25 },
        { code: 'M3' as const, earned: 25, possible: 25 },
        { code: 'M4' as const, earned: 10, possible: 25 },
      ],
      totalEarned: 50,
      totalPossible: 100,
    };
    const topics = [
      { id: 'topic_m1', subsection: { section: { domain: { code: 'M1' } } } },
      { id: 'topic_m2', subsection: { section: { domain: { code: 'M2' } } } },
      { id: 'topic_m3', subsection: { section: { domain: { code: 'M3' } } } },
    ];

    beforeEach(() => {
      prisma.topic.findMany.mockResolvedValue(topics);
      prisma.masteryEstimate.findMany.mockResolvedValue([]);
    });

    it('runs in a transaction with a longer timeout than Prisma defaults', async () => {
      await service.recordPreAssessmentResult(input);

      expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
        timeout: 15_000,
        maxWait: 5_000,
      });
    });

    it('stores the result and seeds every topic plus a baseline snapshot', async () => {
      const stored = await service.recordPreAssessmentResult(input);

      expect(prisma.diagnosticResult.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: 'user_1',
          questionSetVersion: 1,
          form: 'A',
          responses: input.responses,
          domainScores: input.domains,
          totalEarned: 50,
          totalPossible: 100,
        }),
      });
      // Scaled linearly to the 0.25 diagnostic ceiling: (earned / possible) * 0.25, possible=25.
      // M1 (15,25)→0.6*0.25=0.15, M2 (0,25)→0, M3 (25,25)→1.0*0.25=0.25.
      expect(prisma.masteryEstimate.createMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: [
            expect.objectContaining({ topicId: 'topic_m1', estimate: 0.15, observationCount: 0 }),
            expect.objectContaining({ topicId: 'topic_m2', estimate: 0, observationCount: 0 }),
            expect.objectContaining({ topicId: 'topic_m3', estimate: 0.25, observationCount: 0 }),
          ],
        }),
      );
      expect(prisma.masterySnapshot.createMany).toHaveBeenCalledWith({
        data: [
          expect.objectContaining({
            topicId: 'topic_m1',
            estimate: 0.15,
            isBaseline: true,
            sessionId: null,
          }),
          expect.objectContaining({
            topicId: 'topic_m2',
            estimate: 0,
            isBaseline: true,
            sessionId: null,
          }),
          expect.objectContaining({
            topicId: 'topic_m3',
            estimate: 0.25,
            isBaseline: true,
            sessionId: null,
          }),
        ],
      });
      expect(stored).toMatchObject({ version: 1, form: 'A', totalEarned: 50, totalPossible: 100 });
    });

    it('seeds a topic near a tested one from that item’s own result, not the domain blanket', async () => {
      // M1 domain blanket: 10/25 * 0.25 = 0.1. One M1 item tested "SQL DDL" directly (5/5 correct).
      const nearbyInput = {
        ...input,
        responses: [
          {
            questionId: 'dx-a-m1-1',
            choice: 1,
            timeMs: 4000,
            earned: 5,
            points: 5,
            module: 'M1',
            topicName: 'SQL DDL',
          },
        ],
        domains: [
          { code: 'M1' as const, earned: 10, possible: 25 },
          { code: 'M2' as const, earned: 0, possible: 25 },
          { code: 'M3' as const, earned: 0, possible: 25 },
          { code: 'M4' as const, earned: 0, possible: 25 },
        ],
      };
      const hierarchyTopics = [
        // Exact match: same topic as the tested item.
        {
          id: 'topic_exact',
          name: 'SQL DDL',
          subsection: {
            id: 'sub_sql',
            section: { id: 'sec_db_programming', domain: { code: 'M1' } },
          },
        },
        // Same Subsection as the tested item, different Topic: distance 1.
        {
          id: 'topic_neighbor',
          name: 'SQL DML',
          subsection: {
            id: 'sub_sql',
            section: { id: 'sec_db_programming', domain: { code: 'M1' } },
          },
        },
        // Same Section, different Subsection: distance 2.
        {
          id: 'topic_farther',
          name: 'Query Optimization',
          subsection: {
            id: 'sub_query_apps',
            section: { id: 'sec_db_programming', domain: { code: 'M1' } },
          },
        },
        // Different Section entirely: falls back to the domain blanket.
        {
          id: 'topic_distant',
          name: 'What is a Transaction',
          subsection: {
            id: 'sub_concurrency',
            section: { id: 'sec_db_operations', domain: { code: 'M1' } },
          },
        },
      ];
      prisma.topic.findMany.mockResolvedValue(hierarchyTopics);

      await service.recordPreAssessmentResult(nearbyInput);

      const seeded = prisma.masteryEstimate.createMany.mock.calls[0]![0].data as Array<{
        topicId: string;
        estimate: number;
      }>;
      const estimateFor = (topicId: string) =>
        seeded.find((row) => row.topicId === topicId)?.estimate;
      expect(estimateFor('topic_exact')).toBeCloseTo(0.25, 10); // 5/5 * 0.25 ceiling, full weight
      expect(estimateFor('topic_neighbor')).toBeCloseTo(0.25 * 0.6, 10); // distance-1 decay
      expect(estimateFor('topic_farther')).toBeCloseTo(0.25 * 0.3, 10); // distance-2 decay
      expect(estimateFor('topic_distant')).toBeCloseTo(0.1, 10); // domain blanket: 10/25 * 0.25
    });

    it('seeds exactly 0 everywhere for an all-skipped attempt', async () => {
      await service.recordPreAssessmentResult({
        ...input,
        responses: [],
        domains: input.domains.map((domain) => ({ ...domain, earned: 0 })),
        totalEarned: 0,
      });

      const seeded = prisma.masteryEstimate.createMany.mock.calls[0]![0].data as Array<{
        estimate: number;
      }>;
      // 0/25 scales to 0/0.25 = 0 exactly — a zero diagnostic result is a true zero, not a floor.
      expect(seeded.every((row) => row.estimate === 0)).toBe(true);
    });

    it('recomputes already-practised topics from the new prior instead of zeroing them', async () => {
      prisma.masteryEstimate.findMany.mockResolvedValue([{ topicId: 'topic_m1' }]);
      prisma.questionResponse.findMany.mockResolvedValue([
        {
          isCorrect: true,
          question: { topicId: 'topic_m1', type: 'MULTIPLE_CHOICE' },
          session: { mode: 'ZEN' },
        },
      ]);

      await service.recordPreAssessmentResult(input);

      const created = prisma.masteryEstimate.createMany.mock.calls[0]![0].data as Array<{
        topicId: string;
      }>;
      expect(created.map((row) => row.topicId)).toEqual(['topic_m2', 'topic_m3']);
      // M1's scaled prior: (15/25) * 0.25 = 0.15 (the raw ratio was 0.6).
      const expected = bktUpdate(0.15, {
        isCorrect: true,
        guess: BKT_GUESS,
        isLearningOpportunity: true,
      });
      expect(prisma.masteryEstimate.update).toHaveBeenCalledWith({
        where: { userId_topicId: { userId: 'user_1', topicId: 'topic_m1' } },
        data: expect.objectContaining({ estimate: expected, observationCount: 1 }),
      });
    });

    it('seeds with skipDuplicates so a concurrently created estimate does not abort the transaction', async () => {
      await service.recordPreAssessmentResult(input);

      expect(prisma.masteryEstimate.createMany).toHaveBeenCalledWith(
        expect.objectContaining({ skipDuplicates: true }),
      );
    });

    it('maps a second submission to PRE_ASSESSMENT_ALREADY_COMPLETED', async () => {
      prisma.diagnosticResult.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: 'P2002',
          clientVersion: '7.10.0',
        }),
      );
      prisma.diagnosticResult.count.mockResolvedValue(1);

      const error = await service
        .recordPreAssessmentResult(input)
        .catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getResponse()).toMatchObject({
        code: 'PRE_ASSESSMENT_ALREADY_COMPLETED',
      });
    });

    it('rethrows an unrelated P2002 when no result exists', async () => {
      const original = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '7.10.0',
      });
      prisma.masteryEstimate.createMany.mockRejectedValue(original);
      prisma.diagnosticResult.count.mockResolvedValue(0);

      const error = await service
        .recordPreAssessmentResult(input)
        .catch((caught: unknown) => caught);

      expect(error).not.toBeInstanceOf(ConflictException);
      expect(error).toBe(original);
    });
  });

  describe('getPreAssessmentResult / hasPreAssessmentResult', () => {
    it('returns null / false when there is no result', async () => {
      expect(await service.getPreAssessmentResult('user_1')).toBeNull();
      expect(await service.hasPreAssessmentResult('user_1')).toBe(false);
    });

    it('maps a stored row', async () => {
      const submittedAt = new Date('2026-11-01T05:00:00Z');
      prisma.diagnosticResult.findUnique.mockResolvedValue({
        questionSetVersion: 1,
        form: 'A',
        domainScores: [{ code: 'M1', earned: 15, possible: 25 }],
        totalEarned: 15,
        totalPossible: 100,
        submittedAt,
      });
      prisma.diagnosticResult.count.mockResolvedValue(1);

      expect(await service.getPreAssessmentResult('user_1')).toEqual({
        version: 1,
        form: 'A',
        domains: [{ code: 'M1', earned: 15, possible: 25 }],
        totalEarned: 15,
        totalPossible: 100,
        submittedAt,
      });
      expect(await service.hasPreAssessmentResult('user_1')).toBe(true);
    });
  });

  describe('getSessionResponseDetails (Mock Exam)', () => {
    const question = (text: string) => ({
      type: 'MCQ',
      criticalThinkingScore: null,
      questionText: text,
      aiExplanationText: '',
      mcqOption: { options: ['a', 'b'], correctAnswer: ['a'] },
      modelAnswer: null,
      topic: {
        id: 'topic_1',
        name: 'Topic',
        subsection: { section: { domain: { code: 'M1', name: 'Domain' } } },
      },
    });

    it('lists every paper slot in paper order, with unanswered questions marked', async () => {
      prisma.practiceSession.findUnique.mockResolvedValue({
        id: 'attempt_1',
        userId: 'user_1',
        mode: 'MOCK_EXAM',
        servedItemIds: [],
      });
      // Paper order is q2, q1, q3; only q1 and q3 were answered (recorded in a different order).
      prisma.mockExamItem.findMany.mockResolvedValue([
        { questionId: 'q2' },
        { questionId: 'q1' },
        { questionId: 'q3' },
      ]);
      prisma.questionResponse.findMany.mockResolvedValue(
        ['q3', 'q1'].map((questionId) => ({
          questionId,
          isCorrect: true,
          pointsAwarded: 5,
          maxPoints: 5,
          responsePayload: { value: 'a' },
          question: question(questionId),
        })),
      );
      prisma.question.findMany.mockResolvedValue([{ id: 'q2', ...question('q2') }]);

      const details = await service.getSessionResponseDetails('user_1', 'attempt_1');

      expect(details.map((detail) => [detail.questionId, detail.answered])).toEqual([
        ['q2', false],
        ['q1', true],
        ['q3', true],
      ]);
    });
  });

  describe('listAvailableSimulationExams', () => {
    const paper = [
      { questionId: 'qa', position: 1, points: 20, displayNumber: 1, partNumber: 1 },
      { questionId: 'qb', position: 2, points: 50, displayNumber: 1, partNumber: 2 },
      { questionId: 'qc', position: 3, points: 30, displayNumber: 2, partNumber: null },
    ];

    it('lists a fully published exam with its item count and point total', async () => {
      prisma.simulationExam.findMany.mockResolvedValue([
        { id: 'e1', name: 'Paper A', _count: { items: 3 } },
      ]);
      prisma.simulationExamItem.findMany.mockResolvedValue(paper);

      await expect(service.listAvailableSimulationExams()).resolves.toEqual([
        { id: 'e1', name: 'Paper A', itemCount: 3, numberedQuestionCount: 2, totalPoints: 100 },
      ]);
    });

    it('leaves out an exam with an unpublished slot', async () => {
      prisma.simulationExam.findMany.mockResolvedValue([
        { id: 'e1', name: 'Paper A', _count: { items: 4 } },
      ]);
      prisma.simulationExamItem.findMany.mockResolvedValue(paper);

      await expect(service.listAvailableSimulationExams()).resolves.toEqual([]);
    });

    it('leaves out an exam with no published slot, and returns [] with no exam', async () => {
      prisma.simulationExam.findMany.mockResolvedValue([
        { id: 'e1', name: 'Paper A', _count: { items: 2 } },
      ]);
      prisma.simulationExamItem.findMany.mockResolvedValue([]);
      await expect(service.listAvailableSimulationExams()).resolves.toEqual([]);

      prisma.simulationExam.findMany.mockResolvedValue([]);
      await expect(service.listAvailableSimulationExams()).resolves.toEqual([]);
    });
  });
});
