/** Time source, injectable so tests don't wait in real time. */
export interface LimiterClock {
  now(): number;
  sleep(ms: number): Promise<void>;
}

const REAL_CLOCK: LimiterClock = {
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

const WINDOW_MS = 60_000;

/**
 * @description One shared gate in front of every outgoing AI call, so a burst (a Mock Exam
 * submission, or several students at once) is spread out instead of tripping the provider's
 * quota. Two limits: at most `maxConcurrent` calls in flight, and at most `maxPerMinute` calls
 * *started* in any rolling minute (0 = no per-minute cap). A call over a limit waits its turn
 * rather than failing. Held in this process — fine for the single API instance this deployment
 * runs; with several instances each would get its own allowance.
 */
export class AiCallLimiter {
  private active = 0;
  private readonly waiters: Array<() => void> = [];
  private starts: number[] = [];

  constructor(
    private readonly maxConcurrent: number,
    private readonly maxPerMinute: number,
    private readonly clock: LimiterClock = REAL_CLOCK,
  ) {}

  /** Runs `task` once a slot is free and the per-minute allowance has room. */
  async run<T>(task: () => Promise<T>): Promise<T> {
    await this.acquire();
    try {
      return await task();
    } finally {
      this.release();
    }
  }

  private async acquire(): Promise<void> {
    if (this.active >= Math.max(1, this.maxConcurrent)) {
      // The slot is handed straight to us by `release`, so `active` is already counting it.
      await new Promise<void>((resolve) => this.waiters.push(resolve));
    } else {
      this.active += 1;
    }

    if (this.maxPerMinute <= 0) return;
    for (;;) {
      const now = this.clock.now();
      this.starts = this.starts.filter((startedAt) => now - startedAt < WINDOW_MS);
      if (this.starts.length < this.maxPerMinute) {
        this.starts.push(now);
        return;
      }
      await this.clock.sleep(Math.max(1, this.starts[0]! + WINDOW_MS - now));
    }
  }

  private release(): void {
    const next = this.waiters.shift();
    if (next) next();
    else this.active -= 1;
  }
}
