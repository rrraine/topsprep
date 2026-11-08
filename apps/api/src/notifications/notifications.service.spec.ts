import { NotFoundException } from '@nestjs/common';
import { NotificationKind } from '@topsprep/db';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/index.js';
import type { RedisService } from '../redis/index.js';
import type { NotificationDraft } from './notification-rules.util.js';
import { NotificationsService } from './notifications.service.js';

const NOW = new Date('2026-10-14T04:00:00Z');

const draft = (overrides: Partial<NotificationDraft> = {}): NotificationDraft => ({
  kind: NotificationKind.ITEMS_ADDED,
  dedupeKey: 'items-added:2026-10-14',
  title: '3 new practice items added',
  body: 'M1 · 3',
  href: '/content-bank',
  occurredAt: NOW,
  ...overrides,
});

describe('NotificationsService', () => {
  let prisma: {
    notification: Record<
      'findMany' | 'createMany' | 'update' | 'updateMany' | 'deleteMany',
      ReturnType<typeof vi.fn>
    >;
    studentNotificationPreference: Record<'findUnique' | 'upsert', ReturnType<typeof vi.fn>>;
    $transaction: ReturnType<typeof vi.fn>;
  };
  let redis: { exists: ReturnType<typeof vi.fn>; setWithTtl: ReturnType<typeof vi.fn> };
  let service: NotificationsService;

  beforeEach(() => {
    prisma = {
      notification: {
        findMany: vi.fn().mockResolvedValue([]),
        createMany: vi.fn((args: unknown) => ({ op: 'createMany', args })),
        update: vi.fn((args: unknown) => ({ op: 'update', args })),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        deleteMany: vi.fn((args: unknown) => ({ op: 'deleteMany', args })),
      },
      studentNotificationPreference: {
        findUnique: vi.fn().mockResolvedValue(null),
        upsert: vi.fn(),
      },
      $transaction: vi.fn().mockResolvedValue([]),
    };
    redis = { exists: vi.fn().mockResolvedValue(false), setWithTtl: vi.fn() };
    service = new NotificationsService(
      prisma as unknown as PrismaService,
      redis as unknown as RedisService,
    );
  });

  describe('applyPlan', () => {
    it('creates new drafts and prunes rows past retention', async () => {
      await service.applyPlan('u1', { drafts: [draft()], withdrawPrefixes: [] }, NOW);

      expect(prisma.notification.createMany).toHaveBeenCalledWith({
        data: [expect.objectContaining({ userId: 'u1', dedupeKey: 'items-added:2026-10-14' })],
        skipDuplicates: true,
      });
      expect(prisma.notification.deleteMany).toHaveBeenCalledWith({
        where: { userId: 'u1', occurredAt: { lt: new Date('2026-09-14T04:00:00Z') } },
      });
    });

    it('rewrites a refreshable digest whose count changed and marks it unread again', async () => {
      prisma.notification.findMany.mockResolvedValue([
        {
          id: 'n1',
          dedupeKey: 'items-added:2026-10-14',
          title: '2 new practice items added',
          body: 'M1 · 2',
        },
      ]);

      await service.applyPlan(
        'u1',
        { drafts: [draft({ refreshable: true })], withdrawPrefixes: [] },
        NOW,
      );

      expect(prisma.notification.createMany).toHaveBeenCalledWith(
        expect.objectContaining({ data: [] }),
      );
      expect(prisma.notification.update).toHaveBeenCalledWith({
        where: { id: 'n1' },
        data: expect.objectContaining({ title: '3 new practice items added', readAt: null }),
      });
    });

    it('leaves an existing non-refreshable notification alone (keeps it read)', async () => {
      prisma.notification.findMany.mockResolvedValue([
        { id: 'n1', dedupeKey: 'items-added:2026-10-14', title: 'old', body: 'old' },
      ]);
      await service.applyPlan('u1', { drafts: [draft()], withdrawPrefixes: [] }, NOW);
      expect(prisma.notification.update).not.toHaveBeenCalled();
    });

    it('withdraws only unread rows under the given prefixes', async () => {
      await service.applyPlan(
        'u1',
        { drafts: [], withdrawPrefixes: ['study-reminder:', 'mock-exam-open:'] },
        NOW,
      );
      expect(prisma.notification.deleteMany).toHaveBeenCalledWith({
        where: {
          userId: 'u1',
          readAt: null,
          OR: [
            { dedupeKey: { startsWith: 'study-reminder:' } },
            { dedupeKey: { startsWith: 'mock-exam-open:' } },
          ],
        },
      });
    });

    it('skips drafts already older than retention, so pruned rows never come back', async () => {
      await service.applyPlan(
        'u1',
        { drafts: [draft({ occurredAt: new Date('2026-08-01T00:00:00Z') })], withdrawPrefixes: [] },
        NOW,
      );
      expect(prisma.notification.createMany).toHaveBeenCalledWith(
        expect.objectContaining({ data: [] }),
      );
    });
  });

  describe('getOverview', () => {
    it('refreshes at most once a minute and still lists when the rules throw', async () => {
      const buildPlan = vi.fn().mockRejectedValue(new Error('boom'));
      prisma.notification.findMany.mockResolvedValue([
        {
          id: 'n1',
          kind: NotificationKind.MOCK_EXAM_RESULT,
          title: 'Your Mock Exam report is ready',
          body: 'Level 3',
          href: '/practice/mock-exam/a/result',
          occurredAt: NOW,
          readAt: null,
        },
      ]);

      const overview = await service.getOverview('u1', buildPlan);
      expect(buildPlan).toHaveBeenCalledTimes(1);
      expect(redis.setWithTtl).toHaveBeenCalledWith('notifications:refreshed:u1', '1', 60);
      expect(overview.items[0]).toMatchObject({
        id: 'n1',
        icon: 'result',
        isRead: false,
        href: '/practice/mock-exam/a/result',
      });

      redis.exists.mockResolvedValue(true);
      await service.getOverview('u1', buildPlan);
      expect(buildPlan).toHaveBeenCalledTimes(1);
    });
  });

  it("won't mark another user's notification read", async () => {
    prisma.notification.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.markRead('u1', 'someone-elses')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.notification.updateMany).toHaveBeenCalledWith({
      where: { id: 'someone-elses', userId: 'u1' },
      data: { readAt: expect.any(Date) },
    });
  });

  describe('getPreferences/updatePreferences', () => {
    it('returns the all-default preferences before the student has ever saved a row', async () => {
      const preferences = await service.getPreferences('u1');

      expect(preferences).toEqual({
        studyReminders: true,
        weeklyProgressReport: true,
        newQuestionSets: false,
        reminderTime: '20:00',
        reminderDays: [0, 1, 2, 3, 4],
      });
      expect(prisma.studentNotificationPreference.findUnique).toHaveBeenCalledWith({
        where: { userId: 'u1' },
      });
    });

    it("returns the student's own saved row once it exists", async () => {
      prisma.studentNotificationPreference.findUnique.mockResolvedValue({
        studyReminders: false,
        weeklyProgressReport: false,
        newQuestionSets: true,
        reminderTime: '07:30',
        reminderDays: [5, 6],
      });

      const preferences = await service.getPreferences('u1');

      expect(preferences).toEqual({
        studyReminders: false,
        weeklyProgressReport: false,
        newQuestionSets: true,
        reminderTime: '07:30',
        reminderDays: [5, 6],
      });
    });

    it('upserts the submitted preferences wholesale', async () => {
      const submitted = {
        studyReminders: false,
        weeklyProgressReport: true,
        newQuestionSets: true,
        reminderTime: '06:00',
        reminderDays: [1, 3, 5],
      };
      prisma.studentNotificationPreference.upsert.mockResolvedValue(submitted);

      const result = await service.updatePreferences('u1', submitted);

      expect(prisma.studentNotificationPreference.upsert).toHaveBeenCalledWith({
        where: { userId: 'u1' },
        create: { userId: 'u1', ...submitted },
        update: { ...submitted },
      });
      expect(result).toEqual(submitted);
    });
  });
});
