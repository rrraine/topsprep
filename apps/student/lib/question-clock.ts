/** Time owed to a question when the clock stops on it. */
export interface ClockCharge {
  questionId: string;
  ms: number;
}

/**
 * @description Measures how long each pre-assessment question is on screen. `switchTo` moves
 * the clock to another question (charging the previous one), `pause`/`resume` stop and restart
 * it while the tab is hidden, so time in another app isn't counted.
 */
export class QuestionClock {
  private activeId: string | null = null;
  private startedAt: number | null = null;

  /** Starts timing `questionId` (or nothing); returns the time owed to the previous question. */
  switchTo(questionId: string | null, now: number): ClockCharge | null {
    const charge = this.stop(now);
    this.activeId = questionId;
    this.startedAt = questionId === null ? null : now;
    return charge;
  }

  /** Stops counting (tab hidden, or submitting); returns the time owed so far. */
  pause(now: number): ClockCharge | null {
    const charge = this.stop(now);
    this.startedAt = null;
    return charge;
  }

  /** Restarts counting on the current question after a pause. */
  resume(now: number): void {
    if (this.activeId !== null && this.startedAt === null) this.startedAt = now;
  }

  private stop(now: number): ClockCharge | null {
    if (this.activeId === null || this.startedAt === null) return null;
    const charge = { questionId: this.activeId, ms: Math.max(0, now - this.startedAt) };
    this.startedAt = now;
    return charge;
  }
}
