import { describe, expect, it } from 'vitest';
import { QuestionClock } from './question-clock';

describe('QuestionClock', () => {
  it('charges the previous question when switching', () => {
    const clock = new QuestionClock();
    expect(clock.switchTo('q1', 1000)).toBeNull();
    expect(clock.switchTo('q2', 4000)).toEqual({ questionId: 'q1', ms: 3000 });
    expect(clock.switchTo(null, 6000)).toEqual({ questionId: 'q2', ms: 2000 });
  });

  it('does not count time while paused (tab hidden)', () => {
    const clock = new QuestionClock();
    clock.switchTo('q1', 0);
    expect(clock.pause(2000)).toEqual({ questionId: 'q1', ms: 2000 });
    clock.resume(60_000);
    expect(clock.switchTo('q2', 61_000)).toEqual({ questionId: 'q1', ms: 1000 });
  });

  it('ignores repeated pauses and resumes', () => {
    const clock = new QuestionClock();
    clock.switchTo('q1', 0);
    clock.pause(1000);
    expect(clock.pause(5000)).toBeNull();
    clock.resume(6000);
    clock.resume(7000);
    expect(clock.pause(8000)).toEqual({ questionId: 'q1', ms: 2000 });
  });
});
