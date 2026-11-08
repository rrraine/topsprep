import { randomUUID } from 'node:crypto';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { NotificationKind } from '@topsprep/db';
import {
  DEFAULT_STUDENT_NOTIFICATION_PREFERENCES,
  type NotificationsOverview,
  type StudentNotificationPreferences,
} from '@topsprep/types';
import { PrismaService } from '../prisma/index.js';
import { RedisService } from '../redis/index.js';
import {
  NOTIFICATION_ICON_BY_KIND,
  NOTIFICATION_RETENTION_DAYS,
  formatNotificationTimestamp,
  type NotificationPlan,
} from './notification-rules.util.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
/** Newest notifications returned to the bell. */
const OVERVIEW_LIMIT = 30;
/** Minimum gap between two rule runs for one user — the bell polls every minute on every page. */
const REFRESH_INTERVAL_SECONDS = 60;

/**
 * @description Internal-only — owns the `notifications` table. Notifications are derived, not
 * pushed: when a user's bell loads, the caller (`student/` or `admin/`) gathers signals from the
 * modules that own them and hands this service a `NotificationPlan`, which is applied
 * idempotently by `dedupeKey` (at most once a minute per user), then the latest rows are listed.
 * That way nothing has to remember to "send" a notification — a bulk item import, a Mock Exam
 * auto-submitted at its deadline, or a student who simply stopped studying is picked up the same
 * way.
 *
 * The one exception is `push`, for events that leave nothing behind to derive from (a deleted
 * Content Bank question).
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  /**
   * @description Refreshes the user's notifications from `buildPlan` (rate-limited per user), then
   * returns the newest ones. A failing rule run is logged and skipped — the bell still lists what's
   * already stored rather than erroring.
   */
  async getOverview(
    userId: string,
    buildPlan: (now: Date) => Promise<NotificationPlan>,
  ): Promise<NotificationsOverview> {
    const now = new Date();
    if (await this.claimRefresh(userId)) {
      try {
        await this.applyPlan(userId, await buildPlan(now), now);
      } catch (error) {
        this.logger.warn(`Notification refresh for ${userId} failed: ${(error as Error).message}`);
      }
    }
    return this.list(userId, now);
  }

  async list(userId: string, now: Date = new Date()): Promise<NotificationsOverview> {
    const rows = await this.prisma.notification.findMany({
      where: { userId },
      orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
      take: OVERVIEW_LIMIT,
    });
    return {
      items: rows.map((row) => ({
        id: row.id,
        title: row.title,
        description: row.body,
        timestampLabel: formatNotificationTimestamp(row.occurredAt, now),
        isRead: row.readAt !== null,
        icon: NOTIFICATION_ICON_BY_KIND[row.kind],
        href: row.href,
        occurredAt: row.occurredAt.toISOString(),
      })),
    };
  }

  async markRead(userId: string, notificationId: string): Promise<void> {
    const { count } = await this.prisma.notification.updateMany({
      where: { id: notificationId, userId },
      data: { readAt: new Date() },
    });
    if (count === 0) throw new NotFoundException('Notification not found');
  }

  async markAllRead(userId: string): Promise<void> {
    await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
  }

  /** @description Account Settings' Notifications tab — the defaults until a student saves their
   *  own row (no row is created just by reading). */
  async getPreferences(userId: string): Promise<StudentNotificationPreferences> {
    const row = await this.prisma.studentNotificationPreference.findUnique({ where: { userId } });
    return row ? toPreferences(row) : DEFAULT_STUDENT_NOTIFICATION_PREFERENCES;
  }

  /** @description Upserts the student's preferences wholesale — the Settings form always submits
   *  every field, so there's no partial-update case to merge. */
  async updatePreferences(
    userId: string,
    preferences: StudentNotificationPreferences,
  ): Promise<StudentNotificationPreferences> {
    const row = await this.prisma.studentNotificationPreference.upsert({
      where: { userId },
      create: { userId, ...preferences },
      update: { ...preferences },
    });
    return toPreferences(row);
  }

  /**
   * @description Sends one notification to each of `userIds` right away, for an event that can't
   * be derived later (see the class docs). Each send gets its own `dedupeKey`, so two changes to
   * the same question are two notifications. `href` is null: the bell shows the message itself.
   * @param userIds - Recipients; an empty list is a no-op.
   * @param notice - The kind, title and body every recipient gets.
   */
  async push(
    userIds: string[],
    notice: { kind: NotificationKind; title: string; body: string },
    now: Date = new Date(),
  ): Promise<void> {
    if (userIds.length === 0) return;
    const dedupeKey = `push:${randomUUID()}`;
    await this.prisma.notification.createMany({
      data: userIds.map((userId) => ({
        userId,
        kind: notice.kind,
        title: notice.title,
        body: notice.body,
        href: null,
        dedupeKey,
        occurredAt: now,
      })),
      skipDuplicates: true,
    });
  }

  /**
   * @description Applies a plan: creates missing drafts, rewrites refreshable ones whose text
   * changed (marking them unread again), withdraws unread rows that no longer apply, and prunes
   * rows past retention. Drafts already older than retention are skipped, so a pruned row is never
   * recreated.
   */
  async applyPlan(userId: string, plan: NotificationPlan, now: Date = new Date()): Promise<void> {
    const cutoff = new Date(now.getTime() - NOTIFICATION_RETENTION_DAYS * MS_PER_DAY);
    const drafts = plan.drafts.filter((draft) => draft.occurredAt.getTime() >= cutoff.getTime());

    const existing = await this.prisma.notification.findMany({
      where: { userId, dedupeKey: { in: drafts.map((draft) => draft.dedupeKey) } },
      select: { id: true, dedupeKey: true, title: true, body: true },
    });
    const existingByKey = new Map(existing.map((row) => [row.dedupeKey, row]));

    const toCreate = drafts.filter((draft) => !existingByKey.has(draft.dedupeKey));
    const toRefresh = drafts.filter((draft) => {
      const row = existingByKey.get(draft.dedupeKey);
      return draft.refreshable && row && (row.title !== draft.title || row.body !== draft.body);
    });

    await this.prisma.$transaction([
      this.prisma.notification.createMany({
        data: toCreate.map((draft) => ({
          userId,
          kind: draft.kind,
          title: draft.title,
          body: draft.body,
          href: draft.href,
          dedupeKey: draft.dedupeKey,
          occurredAt: draft.occurredAt,
        })),
        skipDuplicates: true,
      }),
      ...toRefresh.map((draft) =>
        this.prisma.notification.update({
          where: { id: existingByKey.get(draft.dedupeKey)!.id },
          data: {
            title: draft.title,
            body: draft.body,
            href: draft.href,
            occurredAt: draft.occurredAt,
            readAt: null,
          },
        }),
      ),
      ...(plan.withdrawPrefixes.length > 0
        ? [
            this.prisma.notification.deleteMany({
              where: {
                userId,
                readAt: null,
                OR: plan.withdrawPrefixes.map((prefix) => ({
                  dedupeKey: { startsWith: prefix },
                })),
              },
            }),
          ]
        : []),
      this.prisma.notification.deleteMany({ where: { userId, occurredAt: { lt: cutoff } } }),
    ]);
  }

  /** True at most once per `REFRESH_INTERVAL_SECONDS` per user. A race lets two refreshes run,
   *  which is harmless — applying a plan is idempotent. */
  private async claimRefresh(userId: string): Promise<boolean> {
    const key = `notifications:refreshed:${userId}`;
    try {
      if (await this.redis.exists(key)) return false;
      await this.redis.setWithTtl(key, '1', REFRESH_INTERVAL_SECONDS);
    } catch {
      // Redis down: refresh anyway — correctness doesn't depend on the throttle.
    }
    return true;
  }
}

function toPreferences(row: {
  studyReminders: boolean;
  weeklyProgressReport: boolean;
  newQuestionSets: boolean;
  reminderTime: string;
  reminderDays: number[];
}): StudentNotificationPreferences {
  return {
    studyReminders: row.studyReminders,
    weeklyProgressReport: row.weeklyProgressReport,
    newQuestionSets: row.newQuestionSets,
    reminderTime: row.reminderTime,
    reminderDays: row.reminderDays,
  };
}
