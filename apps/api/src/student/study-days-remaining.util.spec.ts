import { describe, expect, it } from 'vitest';
import { studyDaysUntilExam } from './study-days-remaining.util.js';

const ALL_DAYS = [true, true, true, true, true, true, true];
// Monday-first: index 0 = Mon … 6 = Sun.
const WEEKDAYS_ONLY = [true, true, true, true, true, false, false];

describe('studyDaysUntilExam', () => {
  it('is null when no exam date is set', () => {
    expect(studyDaysUntilExam(new Date('2026-10-07T16:00:00Z'), null, ALL_DAYS)).toBeNull();
  });

  it('counts every remaining calendar day when every day is a study day', () => {
    // 2026-10-08 00:00 Asia/Manila, exam at 2026-10-10 00:00 Asia/Manila — 2 full days ahead
    // (Oct 8 and Oct 9; Oct 10 itself is excluded, matching "day before the exam is the last day").
    const now = new Date('2026-10-07T16:00:00Z');
    const examDate = new Date('2026-10-10T00:00:00Z');

    expect(studyDaysUntilExam(now, examDate, ALL_DAYS)).toBe(2);
  });

  it('counts only the matching weekdays when some days are marked rest', () => {
    // 2026-10-08 (Thu) through 2026-10-16 (Fri), exam on 2026-10-17 (Sat). Weekdays-only in that
    // span: Thu 10/8, Fri 10/9, Mon 10/12, Tue 10/13, Wed 10/14, Thu 10/15, Fri 10/16 = 7 days.
    const now = new Date('2026-10-07T16:00:00Z');
    const examDate = new Date('2026-10-17T00:00:00Z');

    expect(studyDaysUntilExam(now, examDate, WEEKDAYS_ONLY)).toBe(7);
  });

  it('is 0 once the exam day itself has arrived, even with every day a study day', () => {
    const examDate = new Date('2026-10-10T00:00:00Z');
    const now = new Date('2026-10-09T16:00:00Z'); // exactly the exam instant

    expect(studyDaysUntilExam(now, examDate, ALL_DAYS)).toBe(0);
  });

  it('is 0 once the exam date has passed', () => {
    const examDate = new Date('2026-10-10T00:00:00Z');
    const now = new Date('2026-10-20T00:00:00Z');

    expect(studyDaysUntilExam(now, examDate, ALL_DAYS)).toBe(0);
  });

  it('counts today itself when today is a study day', () => {
    // now is exactly 00:00 Asia/Manila on 2026-10-09, the day before the exam.
    const examDate = new Date('2026-10-10T00:00:00Z');
    const now = new Date('2026-10-08T16:00:00Z');

    expect(studyDaysUntilExam(now, examDate, ALL_DAYS)).toBe(1);
  });
});
