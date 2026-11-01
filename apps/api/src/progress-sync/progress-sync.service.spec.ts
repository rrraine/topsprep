import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@topsprep/db';
import { vi } from 'vitest';
import { PrismaService } from '../prisma/index.js';
import { BKT_GUESS, BKT_PRIOR_L0, bktPosterior, bktUpdate } from './bkt.util.js';
import { ProgressSyncService } from './progress-sync.service.js';

describe('ProgressSyncService', () => {
  let service: ProgressSyncService;
  let prisma: {
    practiceSession: {
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
      count: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
    };
    practiceItem: {
      findMany: ReturnType<typeof vi.fn>;
    };
    itemResponse: {
      create: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
      groupBy: ReturnType<typeof vi.fn>;
      createMany: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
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
        updateMany: vi.fn(),
      },
      practiceItem: {
        findMany: vi.fn(),
      },
      itemResponse: {
        create: vi.fn(),
        findFirst: vi.fn().mockResolvedValue(null),
        groupBy: vi.fn().mockResolvedValue([]),
        createMany: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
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

    it('throws NotFoundException instead of leaking a silent no-op when nothing matched', async () => {
      prisma.practiceSession.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.completeSession('user_1', 'not-mine')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('throws NotFoundException (not a silent re-arm) when the session is already SUBMITTED', async () => {
      // The IN_PROGRESS scoping in the where-clause means an already-completed session matches
      // nothing here — asserted above — so a duplicate/retried complete call can't push
      // completedAt forward and shift which calendar day the session counts toward.
      prisma.practiceSession.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.completeSession('user_1', 'already-submitted')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('completeSession snapshots', () => {
    it('snapshots the current estimate of every topic the session moved, once per topic', async () => {
      prisma.practiceSession.updateMany.mockResolvedValue({ count: 1 });
      prisma.itemResponse.findMany.mockResolvedValue([
        { item: { topicId: 'topic_a' } },
        { item: { topicId: 'topic_a' } },
        { item: { topicId: 'topic_b' } },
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
      prisma.itemResponse.findMany.mockResolvedValue([]);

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
      topicId: null,
      ...overrides,
    });

    it('accepts an in-progress Zen session for any topic', async () => {
      prisma.practiceSession.findUnique.mockResolvedValue(session({}));

      await expect(
        service.assertPracticeSessionOpen('user_1', 'session_1', 'topic_x'),
      ).resolves.toBeUndefined();
    });

    it("hides another student's session as not found", async () => {
      prisma.practiceSession.findUnique.mockResolvedValue(session({ userId: 'someone_else' }));

      await expect(
        service.assertPracticeSessionOpen('user_1', 'session_1', 'topic_x'),
      ).rejects.toThrow(NotFoundException);
    });

    it.each(['DIAGNOSTIC', 'MOCK_EXAM'])('rejects a %s session', async (mode) => {
      prisma.practiceSession.findUnique.mockResolvedValue(session({ mode }));

      await expect(
        service.assertPracticeSessionOpen('user_1', 'session_1', 'topic_x'),
      ).rejects.toThrow(BadRequestException);
    });

    it('requires a topic for a Study Area session', async () => {
      await expect(service.startSession('user_1', 'STUDY_AREA' as never)).rejects.toThrow(
        BadRequestException,
      );
    });

    it("rejects an item outside a Study Area session's topic", async () => {
      prisma.practiceSession.findUnique.mockResolvedValue(
        session({ mode: 'STUDY_AREA', topicId: 'topic_a' }),
      );

      await expect(
        service.assertPracticeSessionOpen('user_1', 'session_1', 'topic_b'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('recordPracticeResponse', () => {
    const input = {
      userId: 'user_1',
      sessionId: 'session_1',
      itemId: 'item_1',
      topicId: 'topic_a',
      countsTowardMastery: true,
      isCorrect: true,
      pointsAwarded: 5,
      maxPoints: 5,
      responsePayload: { type: 'multiple-choice', selectedOptionId: 'B' },
      gradingDetail: { status: 'graded' },
    };

    beforeEach(() => {
      prisma.practiceSession.findFirst.mockResolvedValue({ id: 'session_1' });
      prisma.topic.findUniqueOrThrow.mockResolvedValue({
        id: 'topic_a',
        code: '1.1.1.1',
        name: 'Topic A',
        subsection: { section: { domain: { code: 'TECHNOLOGY' } } },
      });
    });

    it('stores the graded answer and recomputes the topic with the learning transition', async () => {
      prisma.itemResponse.findMany.mockResolvedValue([
        {
          isCorrect: false,
          item: { topicId: 'topic_a', type: 'MULTIPLE_CHOICE' },
          session: { mode: 'DIAGNOSTIC' },
        },
        {
          isCorrect: true,
          item: { topicId: 'topic_a', type: 'MULTIPLE_CHOICE' },
          session: { mode: 'ZEN' },
        },
      ]);

      const result = await service.recordPracticeResponse(input);

      expect(prisma.itemResponse.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          itemId: 'item_1',
          isCorrect: true,
          pointsAwarded: 5,
          maxPoints: 5,
          responsePayload: input.responsePayload,
        }),
      });
      expect(prisma.$executeRaw).toHaveBeenCalled();
      // Diagnostic miss (no transition), then a Zen hit (with transition) — matches bkt.util.
      const afterMiss = bktPosterior(BKT_PRIOR_L0, false);
      const expected = bktUpdate(afterMiss, {
        isCorrect: true,
        guess: BKT_GUESS,
        isLearningOpportunity: true,
      });
      expect(result).toMatchObject({
        topicId: 'topic_a',
        domainCode: 'TECHNOLOGY',
        observationCount: 2,
      });
      expect(result!.estimate).toBeCloseTo(expected, 10);
      expect(prisma.masteryEstimate.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          update: expect.objectContaining({ estimate: expected, observationCount: 2 }),
        }),
      );
    });

    it('records but never moves mastery for a non-counting or ungraded response', async () => {
      const performance = await service.recordPracticeResponse({
        ...input,
        countsTowardMastery: false,
      });
      const ungraded = await service.recordPracticeResponse({ ...input, isCorrect: null });

      expect(performance).toBeNull();
      expect(ungraded).toBeNull();
      expect(prisma.itemResponse.create).toHaveBeenCalledTimes(2);
      expect(prisma.masteryEstimate.upsert).not.toHaveBeenCalled();
      // Only the per-(session, item) response lock — never the per-topic mastery lock.
      expect(prisma.$executeRaw).toHaveBeenCalledTimes(2);
    });

    it('refuses a second answer to the same item in one session', async () => {
      prisma.itemResponse.findFirst.mockResolvedValue({ id: 'existing' });

      await expect(service.recordPracticeResponse(input)).rejects.toThrow(ConflictException);
      expect(prisma.itemResponse.create).not.toHaveBeenCalled();
    });

    it('rejects when the session was completed while the answer was being graded', async () => {
      prisma.practiceSession.findFirst.mockResolvedValue(null);

      await expect(service.recordPracticeResponse(input)).rejects.toThrow(BadRequestException);
      expect(prisma.itemResponse.create).not.toHaveBeenCalled();
    });

    it("starts the recompute from the topic's domain pre-assessment prior", async () => {
      prisma.diagnosticResult.findUnique.mockResolvedValue({
        domainScores: [{ code: 'M1', earned: 15, possible: 25 }],
      });
      prisma.topic.findMany.mockResolvedValue([
        { id: 'topic_a', subsection: { section: { domain: { code: 'M1' } } } },
      ]);
      prisma.itemResponse.findMany.mockResolvedValue([
        {
          isCorrect: true,
          item: { topicId: 'topic_a', type: 'MULTIPLE_CHOICE' },
          session: { mode: 'ZEN' },
        },
      ]);

      const result = await service.recordPracticeResponse(input);

      const expected = bktUpdate(0.6, {
        isCorrect: true,
        guess: BKT_GUESS,
        isLearningOpportunity: true,
      });
      expect(result!.estimate).toBeCloseTo(expected, 10);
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
          topic: null,
          mockExamReport: null,
        },
        {
          id: 'm1',
          mode: 'MOCK_EXAM',
          completedAt: new Date('2026-10-08T00:00:00Z'),
          startedAt: new Date('2026-10-08T00:00:00Z'),
          topic: null,
          mockExamReport: { projectedScore: 455, answeredCount: 70 },
        },
      ]);
      prisma.itemResponse.groupBy.mockResolvedValueOnce([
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
      prisma.itemResponse.findMany.mockResolvedValue([
        { item: { topicId: 'topic_a' } },
        { item: { topicId: 'topic_a' } },
        { item: { topicId: 'topic_b' } },
      ]);

      const counts = await service.getAnsweredItemCountsByTopic('user_1');

      expect(prisma.itemResponse.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { userId: 'user_1' }, distinct: ['itemId'] }),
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

    it('rejects a topicId on a non-STUDY_AREA mode instead of silently storing it', async () => {
      await expect(service.startSession('user_1', 'ZEN' as never, 'topic_x')).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.practiceSession.create).not.toHaveBeenCalled();
    });

    it('allows a topicId on STUDY_AREA', async () => {
      await service.startSession('user_1', 'STUDY_AREA' as never, 'topic_x');

      expect(prisma.practiceSession.create).toHaveBeenCalledWith({
        data: { userId: 'user_1', mode: 'STUDY_AREA', topicId: 'topic_x' },
      });
    });

    it('flips stale IN_PROGRESS sessions to ABANDONED before creating the new one', async () => {
      vi.useFakeTimers().setSystemTime(NOW);

      await service.startSession('user_1', 'ZEN' as never);

      expect(prisma.practiceSession.updateMany).toHaveBeenCalledWith({
        where: {
          userId: 'user_1',
          status: 'IN_PROGRESS',
          startedAt: { lt: new Date(NOW.getTime() - 6 * 60 * 60 * 1000) },
          // An expired Mock Exam is auto-submitted and scored, never abandoned unscored.
          mode: { not: 'MOCK_EXAM' },
        },
        data: { status: 'ABANDONED' },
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
      await expect(
        service.startSession('user_1', 'ZEN' as never, undefined, targetedConfig),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.practiceSession.create).not.toHaveBeenCalled();
    });

    it('rejects a TARGETED session with no config — it has nothing to route from', async () => {
      await expect(service.startSession('user_1', 'TARGETED' as never)).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.practiceSession.create).not.toHaveBeenCalled();
    });

    it('stores the config on a TARGETED session', async () => {
      await service.startSession('user_1', 'TARGETED' as never, undefined, targetedConfig);

      expect(prisma.practiceSession.create).toHaveBeenCalledWith({
        data: {
          userId: 'user_1',
          mode: 'TARGETED',
          topicId: null,
          config: targetedConfig,
        },
      });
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
      prisma.itemResponse.findMany.mockResolvedValue([]);
    });

    it('scopes the pool to the config topics/types, in creation order', async () => {
      prisma.practiceItem.findMany.mockResolvedValue([{ id: 'item_1' }, { id: 'item_2' }]);

      const result = await service.routeNextItemIds({
        userId: 'user_1',
        sessionId: 'session_1',
        count: 5,
        servedItemIds: [],
        targetMastery: 0.75,
      });

      expect(prisma.practiceItem.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { topicId: { in: ['topic_1'] } } }),
      );
      expect(result.itemIds).toEqual(['item_1', 'item_2']);
    });

    it('excludes answered and already-served items', async () => {
      prisma.itemResponse.findMany.mockResolvedValue([{ itemId: 'item_1' }]);
      prisma.practiceItem.findMany.mockResolvedValue([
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
      prisma.itemResponse.findMany.mockResolvedValue([{ itemId: 'item_1' }]);
      prisma.practiceItem.findMany.mockResolvedValue([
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
      prisma.practiceItem.findMany.mockResolvedValue([{ id: 'item_1' }]);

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

  describe('recordDiagnosticResponses', () => {
    const diagnosticSession = {
      id: 'session_1',
      userId: 'user_1',
      mode: 'DIAGNOSTIC',
      status: 'IN_PROGRESS',
    };

    beforeEach(() => {
      prisma.practiceSession.findUnique.mockResolvedValue(diagnosticSession);
      prisma.practiceSession.updateMany.mockResolvedValue({ count: 1 });
      prisma.itemResponse.createMany.mockResolvedValue({ count: 0 });
      prisma.masteryEstimate.upsert.mockResolvedValue({});
      prisma.masterySnapshot.create.mockResolvedValue({});
    });

    it('rejects an empty responses array without touching the database', async () => {
      await expect(service.recordDiagnosticResponses('user_1', 'session_1', [])).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.practiceSession.findUnique).not.toHaveBeenCalled();
    });

    it('throws NotFoundException for a session that does not belong to this user', async () => {
      prisma.practiceSession.findUnique.mockResolvedValue({
        ...diagnosticSession,
        userId: 'someone_else',
      });

      await expect(
        service.recordDiagnosticResponses('user_1', 'session_1', [
          { itemId: 'item_1', isCorrect: true },
        ]),
      ).rejects.toThrow(NotFoundException);
    });

    it('rejects a non-DIAGNOSTIC session', async () => {
      prisma.practiceSession.findUnique.mockResolvedValue({
        ...diagnosticSession,
        mode: 'STUDY_AREA',
      });

      await expect(
        service.recordDiagnosticResponses('user_1', 'session_1', [
          { itemId: 'item_1', isCorrect: true },
        ]),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects a session that is no longer IN_PROGRESS', async () => {
      prisma.practiceSession.findUnique.mockResolvedValue({
        ...diagnosticSession,
        status: 'SUBMITTED',
      });

      await expect(
        service.recordDiagnosticResponses('user_1', 'session_1', [
          { itemId: 'item_1', isCorrect: true },
        ]),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects an itemId that does not resolve to a real PracticeItem', async () => {
      prisma.practiceItem.findMany.mockResolvedValue([]);

      await expect(
        service.recordDiagnosticResponses('user_1', 'session_1', [
          { itemId: 'item_missing', isCorrect: true },
        ]),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('groups responses by topic, computes a BKT estimate per topic, and persists both tables', async () => {
      vi.useFakeTimers().setSystemTime(NOW);
      prisma.practiceItem.findMany.mockResolvedValue([
        { id: 'item_1', topicId: 'topic_a' },
        { id: 'item_2', topicId: 'topic_a' },
        { id: 'item_3', topicId: 'topic_b' },
      ]);
      const diagnosticRow = (isCorrect: boolean, topicId: string): Record<string, unknown> => ({
        isCorrect,
        item: { topicId, type: 'MULTIPLE_CHOICE' },
        session: { mode: 'DIAGNOSTIC' },
      });
      prisma.itemResponse.findMany.mockResolvedValue([
        diagnosticRow(true, 'topic_a'),
        diagnosticRow(true, 'topic_a'),
        diagnosticRow(false, 'topic_b'),
      ]);
      prisma.topic.findMany.mockResolvedValue([
        {
          id: 'topic_a',
          code: 'TA',
          name: 'Topic A',
          subsection: { section: { domain: { code: 'TECHNOLOGY' } } },
        },
        {
          id: 'topic_b',
          code: 'TB',
          name: 'Topic B',
          subsection: { section: { domain: { code: 'BUSINESS_STRATEGY' } } },
        },
      ]);

      const result = await service.recordDiagnosticResponses('user_1', 'session_1', [
        { itemId: 'item_1', isCorrect: true },
        { itemId: 'item_2', isCorrect: true },
        { itemId: 'item_3', isCorrect: false },
      ]);

      expect(prisma.itemResponse.createMany).toHaveBeenCalledWith({
        data: [
          expect.objectContaining({
            itemId: 'item_1',
            isCorrect: true,
            countsTowardMastery: true,
          }),
          expect.objectContaining({
            itemId: 'item_2',
            isCorrect: true,
            countsTowardMastery: true,
          }),
          expect.objectContaining({
            itemId: 'item_3',
            isCorrect: false,
            countsTowardMastery: true,
          }),
        ],
      });
      expect(prisma.practiceSession.updateMany).toHaveBeenCalledWith({
        where: { id: 'session_1', userId: 'user_1', status: 'IN_PROGRESS' },
        data: expect.objectContaining({ status: 'SUBMITTED' }),
      });
      expect(prisma.masteryEstimate.upsert).toHaveBeenCalledTimes(2);
      expect(prisma.masterySnapshot.create).toHaveBeenCalledTimes(2);

      const byTopic = new Map(result.map((topic) => [topic.topicId, topic]));
      expect(byTopic.get('topic_a')).toMatchObject({
        topicCode: 'TA',
        domainCode: 'TECHNOLOGY',
        observationCount: 2,
      });
      expect(byTopic.get('topic_a')!.estimate).toBeGreaterThan(0.3); // two correct responses
      expect(byTopic.get('topic_b')).toMatchObject({
        topicCode: 'TB',
        domainCode: 'BUSINESS_STRATEGY',
        observationCount: 1,
      });
      expect(byTopic.get('topic_b')!.estimate).toBeLessThan(0.3); // one incorrect response
    });

    it('rejects when a concurrent call already completed the session (transaction race)', async () => {
      prisma.practiceItem.findMany.mockResolvedValue([{ id: 'item_1', topicId: 'topic_a' }]);
      prisma.practiceSession.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.recordDiagnosticResponses('user_1', 'session_1', [
          { itemId: 'item_1', isCorrect: true },
        ]),
      ).rejects.toThrow(BadRequestException);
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
      expect(prisma.masteryEstimate.createMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: [
            expect.objectContaining({ topicId: 'topic_m1', estimate: 0.6, observationCount: 0 }),
            expect.objectContaining({ topicId: 'topic_m2', estimate: 0.05, observationCount: 0 }),
            expect.objectContaining({ topicId: 'topic_m3', estimate: 0.95, observationCount: 0 }),
          ],
        }),
      );
      expect(prisma.masterySnapshot.createMany).toHaveBeenCalledWith({
        data: [
          expect.objectContaining({
            topicId: 'topic_m1',
            estimate: 0.6,
            isBaseline: true,
            sessionId: null,
          }),
          expect.objectContaining({
            topicId: 'topic_m2',
            estimate: 0.05,
            isBaseline: true,
            sessionId: null,
          }),
          expect.objectContaining({
            topicId: 'topic_m3',
            estimate: 0.95,
            isBaseline: true,
            sessionId: null,
          }),
        ],
      });
      expect(stored).toMatchObject({ version: 1, form: 'A', totalEarned: 50, totalPossible: 100 });
    });

    it('seeds 0.05 everywhere for an all-skipped attempt', async () => {
      await service.recordPreAssessmentResult({
        ...input,
        responses: [],
        domains: input.domains.map((domain) => ({ ...domain, earned: 0 })),
        totalEarned: 0,
      });

      const seeded = prisma.masteryEstimate.createMany.mock.calls[0]![0].data as Array<{
        estimate: number;
      }>;
      expect(seeded.every((row) => row.estimate === 0.05)).toBe(true);
    });

    it('recomputes already-practised topics from the new prior instead of zeroing them', async () => {
      prisma.masteryEstimate.findMany.mockResolvedValue([{ topicId: 'topic_m1' }]);
      prisma.itemResponse.findMany.mockResolvedValue([
        {
          isCorrect: true,
          item: { topicId: 'topic_m1', type: 'MULTIPLE_CHOICE' },
          session: { mode: 'ZEN' },
        },
      ]);

      await service.recordPreAssessmentResult(input);

      const created = prisma.masteryEstimate.createMany.mock.calls[0]![0].data as Array<{
        topicId: string;
      }>;
      expect(created.map((row) => row.topicId)).toEqual(['topic_m2', 'topic_m3']);
      const expected = bktUpdate(0.6, {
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
});
