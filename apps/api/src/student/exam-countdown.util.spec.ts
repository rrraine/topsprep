import { describe, expect, it } from 'vitest';
import { daysUntilExamFrom, toExamCountdown } from './exam-countdown.util.js';

describe('toExamCountdown', () => {
  it('shows 0 days 0 hours 1 minute one minute before the exam start (23:59 Manila)', () => {
    const countdown = toExamCountdown(
      new Date('2026-10-06T00:00:00Z'),
      null,
      new Date('2026-10-05T15:59:00Z'),
    );

    expect(countdown).toMatchObject({ days: 0, hours: 0, minutes: 1 });
    expect(daysUntilExamFrom(countdown)).toBe(0);
  });

  it('returns the all-zero/null empty state when no exam date is set', () => {
    const countdown = toExamCountdown(null, null, new Date('2026-09-10T12:00:00Z'));

    expect(countdown).toEqual({
      days: 0,
      hours: 0,
      minutes: 0,
      examDateLabel: null,
      goalLevelLabel: null,
      examHasPassed: false,
    });
  });

  it('still surfaces goalLevelLabel when only the goal level is set', () => {
    const countdown = toExamCountdown(null, 3, new Date('2026-09-10T12:00:00Z'));

    expect(countdown.goalLevelLabel).toBe('Level 3 — Competent');
    expect(countdown.days).toBe(0);
  });

  it('counts down to 00:00 Asia/Manila on the exam date (UTC-16:00 the prior day)', () => {
    // Exam date column round-trips as UTC midnight of the calendar date (@db.Date semantics).
    const examDate = new Date('2026-10-10T00:00:00Z');
    // 2026-10-09 16:00 UTC = 2026-10-10 00:00 Asia/Manila (UTC+8) — exactly 2 days before the
    // exam instant.
    const now = new Date('2026-10-07T16:00:00Z');

    const countdown = toExamCountdown(examDate, 3, now);

    expect(countdown.days).toBe(2);
    expect(countdown.hours).toBe(0);
    expect(countdown.minutes).toBe(0);
    expect(countdown.examDateLabel).toBe('Sat, Oct 10');
    expect(countdown.goalLevelLabel).toBe('Level 3 — Competent');
    expect(countdown.examHasPassed).toBe(false);
  });

  it('splits a partial-day remainder into days/hours/minutes', () => {
    const examDate = new Date('2026-10-10T00:00:00Z');
    // Exam instant is 2026-10-09T16:00:00Z. 1 day, 5 hours, 30 minutes before that:
    const now = new Date('2026-10-08T10:30:00Z');

    const countdown = toExamCountdown(examDate, null, now);

    expect(countdown.days).toBe(1);
    expect(countdown.hours).toBe(5);
    expect(countdown.minutes).toBe(30);
  });

  it('clamps to all-zero once the exam instant has passed, but keeps the date label', () => {
    const examDate = new Date('2026-10-10T00:00:00Z');
    const now = new Date('2026-10-15T00:00:00Z');

    const countdown = toExamCountdown(examDate, null, now);

    expect(countdown.days).toBe(0);
    expect(countdown.hours).toBe(0);
    expect(countdown.minutes).toBe(0);
    expect(countdown.examDateLabel).toBe('Sat, Oct 10');
    expect(countdown.examHasPassed).toBe(true);
  });

  it('treats the exam date itself as already "passed" for recommendation purposes', () => {
    const examDate = new Date('2026-10-10T00:00:00Z');
    // 2026-10-10 23:00 Asia/Manila — still within the exam's calendar day, not the day after.
    const now = new Date('2026-10-10T15:00:00Z');

    const countdown = toExamCountdown(examDate, null, now);

    expect(countdown.days).toBe(0);
    expect(countdown.examHasPassed).toBe(true);
  });

  it('is not yet passed one minute before the exam day starts', () => {
    const examDate = new Date('2026-10-10T00:00:00Z');
    // 2026-10-09 23:59 Asia/Manila = 2026-10-09T15:59:00Z — one minute before the exam instant.
    const now = new Date('2026-10-09T15:59:00Z');

    const countdown = toExamCountdown(examDate, null, now);

    expect(countdown.examHasPassed).toBe(false);
  });

  it('uses the full "month day, year" label once the exam is a year or more away', () => {
    const examDate = new Date('2028-01-01T00:00:00Z');
    const now = new Date('2026-10-07T16:00:00Z');

    const countdown = toExamCountdown(examDate, null, now);

    expect(countdown.days).toBeGreaterThanOrEqual(365);
    expect(countdown.examDateLabel).toBe('January 1, 2028');
  });

  it('clamps to all-zero and flips examHasPassed exactly at the exam instant', () => {
    const examDate = new Date('2026-10-10T00:00:00Z');
    const now = new Date('2026-10-09T16:00:00Z');

    const countdown = toExamCountdown(examDate, null, now);

    expect(countdown.days).toBe(0);
    expect(countdown.hours).toBe(0);
    expect(countdown.minutes).toBe(0);
    expect(countdown.examHasPassed).toBe(true);
  });
});

describe('daysUntilExamFrom', () => {
  it('mirrors countdown.days when an exam date is set', () => {
    const countdown = toExamCountdown(
      new Date('2026-10-10T00:00:00Z'),
      null,
      new Date('2026-10-07T16:00:00Z'),
    );

    expect(daysUntilExamFrom(countdown)).toBe(countdown.days);
  });

  it('is null when no exam date is set, even though countdown.days is 0', () => {
    const countdown = toExamCountdown(null, null, new Date('2026-09-10T12:00:00Z'));

    expect(daysUntilExamFrom(countdown)).toBeNull();
  });
});
