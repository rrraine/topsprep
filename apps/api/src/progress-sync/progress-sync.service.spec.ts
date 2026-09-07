import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { vi } from 'vitest';
import { PrismaService } from '../prisma/index.js';
import { ProgressSyncService } from './progress-sync.service.js';

describe('ProgressSyncService', () => {
  let service: ProgressSyncService;
  let prisma: {
    practiceSession: {
      findMany: ReturnType<typeof vi.fn>;
      count: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
    };
  };

  beforeEach(async () => {
    prisma = {
      practiceSession: {
        findMany: vi.fn(),
        count: vi.fn(),
        create: vi.fn(),
        updateMany: vi.fn(),
      },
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

      const lastWeek = summary.heatmap[summary.heatmap.length - 1];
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

      await service.startSession('user_1', 'STUDY_AREA' as never);

      expect(prisma.practiceSession.updateMany).toHaveBeenCalledWith({
        where: {
          userId: 'user_1',
          status: 'IN_PROGRESS',
          startedAt: { lt: new Date(NOW.getTime() - 6 * 60 * 60 * 1000) },
        },
        data: { status: 'ABANDONED' },
      });
    });
  });
});
