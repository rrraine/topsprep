import { NotificationKind } from '@topsprep/db';
import { describe, expect, it } from 'vitest';
import {
  formatNotificationTimestamp,
  planAdminNotifications,
  planStudentNotifications,
  topicsReachingGoal,
  type AdminNotificationSignals,
  type StudentNotificationSignals,
} from './notification-rules.util.js';

// Wednesday 2026-10-14, 12:00 Asia/Manila. The study week began Monday 2026-10-12 00:00 Manila.
const NOW = new Date('2026-10-14T04:00:00Z');
const WEEK_START = new Date('2026-10-11T16:00:00Z');
const daysAgo = (days: number): Date => new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000);

const student = (
  overrides: Partial<StudentNotificationSignals> = {},
): StudentNotificationSignals => ({
  now: NOW,
  accountCreatedAt: daysAgo(60),
  hasDiagnostic: true,
  lastStudiedAt: NOW,
  targetExamDate: null,
  mockExamAvailable: false,
  mockExamResults: [],
  targetPercent: 70,
  topicsAtGoal: [],
  lastWeek: { answered: 0, graded: 0, correct: 0 },
  newItemsThisWeek: null,
  ...overrides,
});

const keys = (plan: { drafts: { dedupeKey: string }[] }): string[] =>
  plan.drafts.map((draft) => draft.dedupeKey);

describe('planStudentNotifications', () => {
  it('welcomes a new student and points them at the diagnostic until it is done', () => {
    const plan = planStudentNotifications(
      student({ accountCreatedAt: daysAgo(2), hasDiagnostic: false, lastStudiedAt: null }),
    );
    expect(keys(plan)).toEqual(['welcome', 'diagnostic-reminder:2026-10-12']);
    expect(plan.drafts[0]).toMatchObject({ href: '/pre-assessment' });
    expect(plan.withdrawPrefixes).toContain('mock-exam-open:');
  });

  it('withdraws the diagnostic reminder once the diagnostic is done', () => {
    const plan = planStudentNotifications(student());
    expect(keys(plan)).toEqual([]);
    expect(plan.withdrawPrefixes).toEqual(
      expect.arrayContaining(['diagnostic-reminder:', 'study-reminder:', 'mock-exam-open:']),
    );
  });

  it('reminds after two days without a session — without mentioning a streak', () => {
    const plan = planStudentNotifications(student({ lastStudiedAt: daysAgo(3) }));
    const reminder = plan.drafts.find((draft) => draft.kind === NotificationKind.STUDY_REMINDER);
    expect(reminder).toMatchObject({ dedupeKey: 'study-reminder:2026-10-14', href: '/study-plan' });
    expect(reminder?.body).toContain('3 days ago');
    expect(reminder?.body.toLowerCase()).not.toContain('streak');

    expect(keys(planStudentNotifications(student({ lastStudiedAt: daysAgo(1) })))).toEqual([]);
  });

  it("announces this week's Mock Exam from the start of the week", () => {
    const plan = planStudentNotifications(student({ mockExamAvailable: true }));
    expect(plan.drafts).toEqual([
      expect.objectContaining({
        dedupeKey: 'mock-exam-open:2026-10-12',
        occurredAt: WEEK_START,
        href: '/practice/mock-exam',
      }),
    ]);
    expect(plan.withdrawPrefixes).not.toContain('mock-exam-open:');
  });

  it('links each Mock Exam report to its result page', () => {
    const plan = planStudentNotifications(
      student({
        mockExamResults: [
          {
            attemptId: 'attempt-1',
            submittedAt: daysAgo(1),
            projectedScore: 512,
            readinessLabel: 'Level 3',
          },
        ],
      }),
    );
    expect(plan.drafts[0]).toMatchObject({
      kind: NotificationKind.MOCK_EXAM_RESULT,
      dedupeKey: 'mock-exam-result:attempt-1',
      href: '/practice/mock-exam/attempt-1/result',
    });
    expect(plan.drafts[0]?.body).toContain('Level 3 · 512/1000');
  });

  it('counts down to the exam at milestones only', () => {
    const tenDaysOut = planStudentNotifications(
      student({ targetExamDate: new Date('2026-10-24T00:00:00Z') }),
    );
    expect(tenDaysOut.drafts[0]).toMatchObject({
      dedupeKey: 'exam-countdown:2026-10-24:14',
      title: '10 days until your TOPCIT exam',
    });

    const examDay = planStudentNotifications(
      student({ targetExamDate: new Date('2026-10-14T00:00:00Z') }),
    );
    expect(examDay.drafts[0]).toMatchObject({ title: 'Your TOPCIT exam is today' });

    const farOut = student({ targetExamDate: new Date('2027-06-01T00:00:00Z') });
    expect(keys(planStudentNotifications(farOut))).toEqual([]);
    const past = student({ targetExamDate: new Date('2026-10-01T00:00:00Z') });
    expect(keys(planStudentNotifications(past))).toEqual([]);
  });

  it('summarizes last week only when the student answered something', () => {
    const plan = planStudentNotifications(
      student({ lastWeek: { answered: 24, graded: 20, correct: 15 } }),
    );
    expect(plan.drafts[0]).toMatchObject({
      dedupeKey: 'weekly-summary:2026-10-12',
      body: expect.stringContaining('24 questions with 75% accuracy'),
    });
  });

  it("refreshes the week's new-items count as more are added", () => {
    const plan = planStudentNotifications(
      student({ newItemsThisWeek: { count: 1, latestAt: daysAgo(1) } }),
    );
    expect(plan.drafts[0]).toMatchObject({
      dedupeKey: 'new-items:2026-10-12',
      refreshable: true,
      body: expect.stringContaining('1 new item joined'),
    });
  });
});

describe('topicsReachingGoal', () => {
  const snap = (topicId: string, estimate: number, day: number) => ({
    topicId,
    estimate,
    recordedAt: daysAgo(day),
  });

  it('dates the most recent climb past the goal', () => {
    const reached = topicsReachingGoal(
      [snap('a', 0.4, 6), snap('a', 0.72, 4), snap('a', 0.65, 3), snap('a', 0.75, 2)],
      new Map([['a', 0.75]]),
      0.7,
      daysAgo(7),
    );
    expect(reached).toEqual([{ topicId: 'a', estimate: 0.75, reachedAt: daysAgo(2) }]);
  });

  it('skips topics that started above the goal, fell back below it, or crossed long ago', () => {
    const reached = topicsReachingGoal(
      [
        snap('above', 0.8, 5),
        snap('fell', 0.4, 5),
        snap('fell', 0.8, 4),
        snap('old', 0.3, 20),
        snap('old', 0.9, 19),
      ],
      new Map([
        ['above', 0.85],
        ['fell', 0.6],
        ['old', 0.9],
      ]),
      0.7,
      daysAgo(7),
    );
    expect(reached).toEqual([]);
  });
});

describe('planAdminNotifications', () => {
  const admin = (overrides: Partial<AdminNotificationSignals> = {}): AdminNotificationSignals => ({
    now: NOW,
    accountCreatedAt: daysAgo(90),
    itemsAdded: [],
    registrations: [],
    mockExamReports: [],
    pendingReview: { count: 0, latestSubmittedAt: null },
    ungradedResponses: [],
    mockExamPoolReady: true,
    ...overrides,
  });

  it('digests items added per Manila day, by subject', () => {
    const plan = planAdminNotifications(
      admin({
        itemsAdded: [
          { createdAt: new Date('2026-10-14T01:00:00Z'), areaCode: 'M3' },
          { createdAt: new Date('2026-10-14T02:00:00Z'), areaCode: 'M1' },
          { createdAt: new Date('2026-10-14T03:00:00Z'), areaCode: 'M1' },
          // 2026-10-13 23:30 Manila — the previous day
          { createdAt: new Date('2026-10-13T15:30:00Z'), areaCode: 'M2' },
        ],
      }),
    );
    expect(plan.drafts).toEqual([
      expect.objectContaining({
        dedupeKey: 'items-added:2026-10-14',
        title: '3 new practice items added',
        body: 'M1 · 2, M3 · 1 — now live in practice and the Mock Exam pool.',
        occurredAt: new Date('2026-10-14T03:00:00Z'),
        refreshable: true,
      }),
      expect.objectContaining({
        dedupeKey: 'items-added:2026-10-13',
        title: '1 new practice item added',
      }),
    ]);
  });

  it("ignores events from before the admin's account existed", () => {
    const plan = planAdminNotifications(
      admin({
        accountCreatedAt: daysAgo(1),
        registrations: [{ createdAt: daysAgo(3), displayName: 'Ana Cruz' }],
      }),
    );
    expect(keys(plan)).toEqual([]);
  });

  it('names the first two new students and counts the rest', () => {
    const plan = planAdminNotifications(
      admin({
        registrations: ['Ana Cruz', 'Ben Reyes', 'Cy Lim', 'Di Tan'].map((displayName) => ({
          createdAt: daysAgo(0.1),
          displayName,
        })),
      }),
    );
    expect(plan.drafts[0]).toMatchObject({
      title: '4 new students registered',
      body: 'Ana Cruz, Ben Reyes and 2 others',
    });
  });

  it('reports Mock Exams as aggregate scores, never naming a student', () => {
    const plan = planAdminNotifications(
      admin({
        mockExamReports: [
          { generatedAt: daysAgo(0.1), projectedScore: 400, readinessLevel: 3 },
          { generatedAt: daysAgo(0.2), projectedScore: 601, readinessLevel: 4 },
        ],
      }),
    );
    expect(plan.drafts[0]).toMatchObject({
      title: '2 Mock Exams submitted',
      body: 'Average projected score 501/1000 · readiness L3 × 1, L4 × 1.',
    });
  });

  it('flags the review queue, grading failures, and a Mock Exam pool too thin to assemble', () => {
    const plan = planAdminNotifications(
      admin({
        pendingReview: { count: 2, latestSubmittedAt: daysAgo(1) },
        ungradedResponses: [daysAgo(0.1)],
        mockExamPoolReady: false,
      }),
    );
    expect(keys(plan)).toEqual([
      'review-pending:2026-10-14',
      'grading-failures:2026-10-14',
      'mock-pool-low:2026-10-12',
    ]);
    expect(plan.withdrawPrefixes).toEqual([]);

    expect(planAdminNotifications(admin()).withdrawPrefixes).toEqual([
      'review-pending:',
      'mock-pool-low:',
    ]);
  });
});

describe('formatNotificationTimestamp', () => {
  it('reads as relative time on Manila calendar days', () => {
    expect(formatNotificationTimestamp(new Date(NOW.getTime() - 20_000), NOW)).toBe('Just now');
    expect(formatNotificationTimestamp(new Date(NOW.getTime() - 5 * 60_000), NOW)).toBe(
      '5 min ago',
    );
    expect(formatNotificationTimestamp(new Date('2026-10-14T01:00:00Z'), NOW)).toBe('3 hours ago');
    expect(formatNotificationTimestamp(new Date('2026-10-13T10:00:00Z'), NOW)).toBe('Yesterday');
    expect(formatNotificationTimestamp(daysAgo(4), NOW)).toBe('4 days ago');
    expect(formatNotificationTimestamp(new Date('2026-10-01T04:00:00Z'), NOW)).toBe('Oct 1');
  });
});
