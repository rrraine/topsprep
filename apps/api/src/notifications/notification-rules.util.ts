import { NotificationKind } from '@topsprep/db';
import type { NotificationIconKind } from '@topsprep/types';
import { startOfStudyWeek, toStudyDayKey } from '../progress-sync/index.js';

const MS_PER_MINUTE = 60 * 1000;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;
const MS_PER_DAY = 24 * MS_PER_HOUR;

/** Notifications older than this are pruned; every rule only looks back well inside it, so a
 *  pruned row is never generated again. */
export const NOTIFICATION_RETENTION_DAYS = 30;
/** How far back the event-driven rules look (Mock Exam reports, items added, registrations…). */
export const NOTIFICATION_LOOKBACK_DAYS = 7;
/** Days without a completed session before a gentle study reminder. */
export const STUDY_REMINDER_AFTER_DAYS = 2;
/** Days-before-exam milestones the countdown reminder fires at (0 = exam day). */
export const EXAM_COUNTDOWN_MILESTONES = [60, 30, 14, 7, 3, 1, 0] as const;

/** One notification a rule wants to exist. Applied idempotently by `dedupeKey`. */
export interface NotificationDraft {
  kind: NotificationKind;
  dedupeKey: string;
  title: string;
  body: string;
  href: string | null;
  occurredAt: Date;
  /** A running count (e.g. a day's digest): when the text changes, rewrite it and mark it unread. */
  refreshable?: boolean;
}

/** What one refresh does: drafts to create/refresh, and key prefixes whose *unread* rows no
 *  longer apply (e.g. a study reminder after the student studied) and should be withdrawn. */
export interface NotificationPlan {
  drafts: NotificationDraft[];
  withdrawPrefixes: string[];
}

export const NOTIFICATION_ICON_BY_KIND: Record<NotificationKind, NotificationIconKind> = {
  [NotificationKind.WELCOME]: 'tip',
  [NotificationKind.DIAGNOSTIC_REMINDER]: 'reminder',
  [NotificationKind.STUDY_REMINDER]: 'reminder',
  [NotificationKind.MOCK_EXAM_OPEN]: 'countdown',
  [NotificationKind.MOCK_EXAM_RESULT]: 'result',
  [NotificationKind.EXAM_COUNTDOWN]: 'countdown',
  [NotificationKind.TOPIC_GOAL_REACHED]: 'result',
  [NotificationKind.WEEKLY_SUMMARY]: 'tip',
  [NotificationKind.NEW_PRACTICE_ITEMS]: 'content',
  [NotificationKind.ITEMS_ADDED]: 'content',
  [NotificationKind.STUDENTS_REGISTERED]: 'account',
  [NotificationKind.MOCK_EXAM_SUBMITTED]: 'result',
  [NotificationKind.REVIEW_QUEUE_PENDING]: 'reminder',
  [NotificationKind.GRADING_FAILURES]: 'alert',
  [NotificationKind.MOCK_EXAM_POOL_LOW]: 'alert',
};

// ── Student ──────────────────────────────────────────────────────────────────────────────────

export interface StudentMockExamResultSignal {
  attemptId: string;
  submittedAt: Date;
  projectedScore: number;
  readinessLabel: string;
}

export interface StudentTopicGoalSignal {
  topicId: string;
  topicName: string;
  masteryPercent: number;
  reachedAt: Date;
}

/** Everything the student rules read — gathered by `student/` from the owning modules. */
export interface StudentNotificationSignals {
  now: Date;
  accountCreatedAt: Date;
  hasDiagnostic: boolean;
  /** Latest completed session of any mode, or null. */
  lastStudiedAt: Date | null;
  /** `User.targetExamDate` (a calendar date), or null. */
  targetExamDate: Date | null;
  mockExamAvailable: boolean;
  mockExamResults: StudentMockExamResultSignal[];
  targetPercent: number;
  topicsAtGoal: StudentTopicGoalSignal[];
  lastWeek: { answered: number; graded: number; correct: number };
  newItemsThisWeek: { count: number; latestAt: Date } | null;
}

/**
 * @description The student's notifications: reminders and updates about their own study only —
 * nothing compares them with other students (design rule #1), and the study reminder never
 * mentions a streak. Pure, so every rule is unit-tested without a database.
 */
export function planStudentNotifications(signals: StudentNotificationSignals): NotificationPlan {
  const { now } = signals;
  const drafts: NotificationDraft[] = [];
  const withdrawPrefixes: string[] = [];
  const todayKey = toStudyDayKey(now);
  const weekStart = startOfStudyWeek(now);
  const weekKey = toStudyDayKey(weekStart);
  const accountAgeMs = now.getTime() - signals.accountCreatedAt.getTime();

  if (accountAgeMs < NOTIFICATION_LOOKBACK_DAYS * MS_PER_DAY) {
    drafts.push({
      kind: NotificationKind.WELCOME,
      dedupeKey: 'welcome',
      title: 'Welcome to TOPSPREP',
      body: signals.hasDiagnostic
        ? 'Your Study Plan ranks topics by where you need the most work — start with the top one.'
        : 'Start with the diagnostic so your Study Plan can rank topics for you.',
      href: signals.hasDiagnostic ? '/study-plan' : '/pre-assessment',
      occurredAt: signals.accountCreatedAt,
    });
  }

  if (signals.hasDiagnostic) {
    withdrawPrefixes.push('diagnostic-reminder:');
  } else if (accountAgeMs >= MS_PER_DAY) {
    drafts.push({
      kind: NotificationKind.DIAGNOSTIC_REMINDER,
      dedupeKey: `diagnostic-reminder:${weekKey}`,
      title: 'Take the diagnostic',
      body: 'It takes about 20 minutes and sets your starting point, so practice targets your weakest topics first.',
      href: '/pre-assessment',
      occurredAt: now,
    });
  }

  const daysSinceStudy =
    signals.lastStudiedAt === null ? null : studyDaysBetween(signals.lastStudiedAt, now);
  if (daysSinceStudy === 0) {
    withdrawPrefixes.push('study-reminder:');
  } else if (
    signals.hasDiagnostic &&
    daysSinceStudy !== null &&
    daysSinceStudy >= STUDY_REMINDER_AFTER_DAYS
  ) {
    drafts.push({
      kind: NotificationKind.STUDY_REMINDER,
      dedupeKey: `study-reminder:${todayKey}`,
      title: 'Ready for a short session?',
      body: `Your last session was ${daysSinceStudy} days ago. Ten minutes on your top Study Plan topic keeps your progress moving.`,
      href: '/study-plan',
      occurredAt: now,
    });
  }

  if (signals.hasDiagnostic && signals.mockExamAvailable) {
    drafts.push({
      kind: NotificationKind.MOCK_EXAM_OPEN,
      dedupeKey: `mock-exam-open:${weekKey}`,
      title: 'Ready for a Mock Exam this week?',
      body: '75 items in 150 minutes, scored on the TOPCIT structure. Take one whenever you want a fresh estimated score.',
      href: '/practice/mock-exam',
      occurredAt: laterOf(weekStart, signals.accountCreatedAt),
    });
  } else {
    withdrawPrefixes.push('mock-exam-open:');
  }

  for (const result of signals.mockExamResults) {
    drafts.push({
      kind: NotificationKind.MOCK_EXAM_RESULT,
      dedupeKey: `mock-exam-result:${result.attemptId}`,
      title: 'Your Mock Exam report is ready',
      body: `Estimated readiness: ${result.readinessLabel} · ${result.projectedScore}/1000. See your per-subject breakdown.`,
      href: `/practice/mock-exam/${result.attemptId}/result`,
      occurredAt: result.submittedAt,
    });
  }

  const countdown = examCountdownDraft(signals.targetExamDate, now);
  if (countdown) drafts.push(countdown);

  for (const topic of signals.topicsAtGoal) {
    drafts.push({
      kind: NotificationKind.TOPIC_GOAL_REACHED,
      dedupeKey: `topic-goal:${topic.topicId}`,
      title: `Goal reached: ${topic.topicName}`,
      body: `Your mastery estimate is now ${topic.masteryPercent}% (goal ${signals.targetPercent}%). Your Study Plan moves on to other topics.`,
      href: '/progress',
      occurredAt: topic.reachedAt,
    });
  }

  if (signals.lastWeek.answered > 0) {
    const accuracy =
      signals.lastWeek.graded > 0
        ? ` with ${Math.round((signals.lastWeek.correct / signals.lastWeek.graded) * 100)}% accuracy`
        : '';
    drafts.push({
      kind: NotificationKind.WEEKLY_SUMMARY,
      dedupeKey: `weekly-summary:${weekKey}`,
      title: 'Your week in review',
      body: `Last week you answered ${plural(signals.lastWeek.answered, 'question')}${accuracy}. See how your subject profile moved.`,
      href: '/progress?tab=radar',
      occurredAt: weekStart,
    });
  }

  if (signals.hasDiagnostic && signals.newItemsThisWeek && signals.newItemsThisWeek.count > 0) {
    drafts.push({
      kind: NotificationKind.NEW_PRACTICE_ITEMS,
      dedupeKey: `new-items:${weekKey}`,
      title: 'New practice items added',
      body: `${plural(signals.newItemsThisWeek.count, 'new item')} joined the question bank this week — they show up in Zen Mode and your Study Areas.`,
      href: '/practice',
      occurredAt: signals.newItemsThisWeek.latestAt,
      refreshable: true,
    });
  }

  return { drafts, withdrawPrefixes };
}

/**
 * @description Topics whose mastery estimate has climbed from below the goal to at or above it,
 * and when — the most recent upward crossing in the snapshot history. A topic that was already at
 * the goal from its first snapshot (e.g. the diagnostic baseline) didn't "reach" anything, and one
 * that has since dropped back below the goal is skipped.
 * @param snapshots - The student's mastery snapshots, any order.
 * @param currentByTopic - Current estimate (0–1) per topic.
 * @param target - Goal mastery (0–1).
 * @param since - Only crossings at or after this instant.
 */
export function topicsReachingGoal(
  snapshots: { topicId: string; estimate: number; recordedAt: Date }[],
  currentByTopic: Map<string, number>,
  target: number,
  since: Date,
): { topicId: string; estimate: number; reachedAt: Date }[] {
  const byTopic = new Map<string, { estimate: number; recordedAt: Date }[]>();
  for (const snapshot of snapshots) {
    byTopic.set(snapshot.topicId, [...(byTopic.get(snapshot.topicId) ?? []), snapshot]);
  }

  const reached: { topicId: string; estimate: number; reachedAt: Date }[] = [];
  for (const [topicId, history] of byTopic) {
    const current = currentByTopic.get(topicId);
    if (current === undefined || current < target) continue;
    history.sort((a, b) => a.recordedAt.getTime() - b.recordedAt.getTime());
    let lastBelow = -1;
    history.forEach((point, index) => {
      if (point.estimate < target) lastBelow = index;
    });
    const crossing = lastBelow >= 0 ? history[lastBelow + 1] : undefined;
    if (!crossing || crossing.recordedAt.getTime() < since.getTime()) continue;
    reached.push({ topicId, estimate: current, reachedAt: crossing.recordedAt });
  }
  return reached;
}

/** The countdown reminder for the milestone the exam date has just crossed, if any. */
function examCountdownDraft(targetExamDate: Date | null, now: Date): NotificationDraft | null {
  if (!targetExamDate) return null;
  // `targetExamDate` is a bare calendar date (UTC midnight), so its UTC Y/M/D is the date itself.
  const examKey = targetExamDate.toISOString().slice(0, 10);
  const daysLeft = calendarDaysBetween(toStudyDayKey(now), examKey);
  if (daysLeft < 0) return null;

  const milestone = [...EXAM_COUNTDOWN_MILESTONES].reverse().find((day) => daysLeft <= day);
  if (milestone === undefined) return null;

  return {
    kind: NotificationKind.EXAM_COUNTDOWN,
    dedupeKey: `exam-countdown:${examKey}:${milestone}`,
    title:
      daysLeft === 0
        ? 'Your TOPCIT exam is today'
        : `${plural(daysLeft, 'day')} until your TOPCIT exam`,
    body:
      daysLeft === 0
        ? 'Good luck! Rest up — a quick look at your strongest topics is enough today.'
        : daysLeft <= 7
          ? 'Focus on your top Study Plan priorities and take this week’s Mock Exam if you haven’t.'
          : 'Keep a steady pace — your Study Plan re-ranks topics as your mastery changes.',
    href: '/study-plan',
    occurredAt: now,
  };
}

// ── Admin ────────────────────────────────────────────────────────────────────────────────────

/** Everything the admin rules read — gathered by `admin/`, platform-wide. Mock Exam results are
 *  aggregate only: individual students' practice data stays out of Admin views outside consented
 *  pilot contexts (SRS security NFR), so no student is named alongside a score. */
export interface AdminNotificationSignals {
  now: Date;
  itemsAdded: { createdAt: Date; areaCode: string }[];
  registrations: { createdAt: Date; displayName: string }[];
  mockExamReports: { generatedAt: Date; projectedScore: number; readinessLevel: number }[];
  pendingReview: { count: number; latestSubmittedAt: Date | null };
  ungradedResponses: Date[];
  mockExamPoolReady: boolean;
}

/** @description The admin's notifications: new content, new students, Mock Exam activity, and
 *  things that need an admin (the review queue, AI grading failures, a Mock Exam pool too thin to
 *  assemble). Daily digests rather than one row per event, so a bulk import is one notification. */
export function planAdminNotifications(signals: AdminNotificationSignals): NotificationPlan {
  const { now } = signals;
  const drafts: NotificationDraft[] = [];
  const withdrawPrefixes: string[] = [];
  // The whole lookback window, even for a new admin account — admins operate the platform, so
  // the week's activity is relevant to them whenever they joined.
  const since = new Date(now.getTime() - NOTIFICATION_LOOKBACK_DAYS * MS_PER_DAY);
  const weekKey = toStudyDayKey(startOfStudyWeek(now));

  for (const [day, items] of groupByStudyDay(signals.itemsAdded, (item) => item.createdAt, since)) {
    const byArea = countBy(items.map((item) => item.areaCode));
    drafts.push({
      kind: NotificationKind.ITEMS_ADDED,
      dedupeKey: `items-added:${day}`,
      title: `${plural(items.length, 'new practice item')} added`,
      body: `${[...byArea.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([area, count]) => `${area} · ${count}`)
        .join(', ')} — now live in practice and the Mock Exam pool.`,
      href: '/content-bank',
      occurredAt: latest(items.map((item) => item.createdAt)),
      refreshable: true,
    });
  }

  for (const [day, students] of groupByStudyDay(
    signals.registrations,
    (student) => student.createdAt,
    since,
  )) {
    const names = students.map((student) => student.displayName);
    const shown = names.slice(0, 2).join(', ');
    drafts.push({
      kind: NotificationKind.STUDENTS_REGISTERED,
      dedupeKey: `students-registered:${day}`,
      title: `${plural(students.length, 'new student')} registered`,
      body: names.length > 2 ? `${shown} and ${plural(names.length - 2, 'other')}` : shown,
      href: '/user-management',
      occurredAt: latest(students.map((student) => student.createdAt)),
      refreshable: true,
    });
  }

  for (const [day, reports] of groupByStudyDay(
    signals.mockExamReports,
    (report) => report.generatedAt,
    since,
  )) {
    const average = Math.round(
      reports.reduce((sum, report) => sum + report.projectedScore, 0) / reports.length,
    );
    const levels = [...countBy(reports.map((report) => report.readinessLevel)).entries()]
      .sort(([a], [b]) => a - b)
      .map(([level, count]) => `L${level} × ${count}`)
      .join(', ');
    drafts.push({
      kind: NotificationKind.MOCK_EXAM_SUBMITTED,
      dedupeKey: `mock-exams:${day}`,
      title: `${plural(reports.length, 'Mock Exam')} submitted`,
      body: `Average projected score ${average}/1000 · readiness ${levels}.`,
      href: '/dashboard',
      occurredAt: latest(reports.map((report) => report.generatedAt)),
      refreshable: true,
    });
  }

  if (signals.pendingReview.count > 0) {
    drafts.push({
      kind: NotificationKind.REVIEW_QUEUE_PENDING,
      dedupeKey: `review-pending:${toStudyDayKey(now)}`,
      title: `${plural(signals.pendingReview.count, 'draft')} awaiting review`,
      body: 'Drafts stay hidden from students until a second admin approves them.',
      href: '/content-bank',
      occurredAt: signals.pendingReview.latestSubmittedAt ?? now,
      refreshable: true,
    });
  } else {
    withdrawPrefixes.push('review-pending:');
  }

  for (const [day, failures] of groupByStudyDay(signals.ungradedResponses, (at) => at, since)) {
    drafts.push({
      kind: NotificationKind.GRADING_FAILURES,
      dedupeKey: `grading-failures:${day}`,
      title: `${plural(failures.length, 'answer')} couldn't be AI-graded`,
      body: 'They were stored as ungraded — no score was guessed. Usually the AI provider or the code runner was unavailable; check their keys and quota.',
      href: null,
      occurredAt: latest(failures),
      refreshable: true,
    });
  }

  if (signals.mockExamPoolReady) {
    withdrawPrefixes.push('mock-pool-low:');
  } else {
    drafts.push({
      kind: NotificationKind.MOCK_EXAM_POOL_LOW,
      dedupeKey: `mock-pool-low:${weekKey}`,
      title: "The Mock Exam can't be assembled",
      body: "The question bank doesn't have enough items per subject and type for a full 75-item paper, so students see the Mock Exam as unavailable.",
      href: '/content-bank',
      occurredAt: now,
    });
  }

  return { drafts, withdrawPrefixes };
}

// ── Formatting ───────────────────────────────────────────────────────────────────────────────

const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Manila',
  month: 'short',
  day: 'numeric',
});

/** e.g. "Just now", "5 min ago", "3 hours ago", "Yesterday", "4 days ago", "Oct 2". Calendar
 *  days are Asia/Manila days, like every other day boundary in the app. */
export function formatNotificationTimestamp(occurredAt: Date, now: Date): string {
  const elapsedMs = Math.max(0, now.getTime() - occurredAt.getTime());
  if (elapsedMs < MS_PER_MINUTE) return 'Just now';
  if (elapsedMs < MS_PER_HOUR) return `${Math.floor(elapsedMs / MS_PER_MINUTE)} min ago`;
  const days = studyDaysBetween(occurredAt, now);
  if (days === 0) return `${plural(Math.floor(elapsedMs / MS_PER_HOUR), 'hour')} ago`;
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return SHORT_DATE_FORMATTER.format(occurredAt);
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

function laterOf(a: Date, b: Date): Date {
  return a.getTime() >= b.getTime() ? a : b;
}

function latest(dates: Date[]): Date {
  return new Date(Math.max(...dates.map((date) => date.getTime())));
}

function countBy<K>(values: K[]): Map<K, number> {
  const counts = new Map<K, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return counts;
}

/** Groups events from `since` onward by Asia/Manila calendar day. */
function groupByStudyDay<T>(values: T[], at: (value: T) => Date, since: Date): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const value of values) {
    if (at(value).getTime() < since.getTime()) continue;
    const key = toStudyDayKey(at(value));
    groups.set(key, [...(groups.get(key) ?? []), value]);
  }
  return groups;
}

/** Whole calendar days between two `YYYY-MM-DD` keys (b − a). */
function calendarDaysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / MS_PER_DAY);
}

/** Whole Asia/Manila calendar days from `from` to `to`. */
function studyDaysBetween(from: Date, to: Date): number {
  return calendarDaysBetween(toStudyDayKey(from), toStudyDayKey(to));
}
