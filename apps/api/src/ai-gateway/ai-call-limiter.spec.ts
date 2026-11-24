import { describe, expect, it } from 'vitest';
import { AiCallLimiter, type LimiterClock } from './ai-call-limiter.js';

/** A clock where sleeping just advances time — no real waiting. */
function fakeClock(): LimiterClock & { time: number } {
  const clock = {
    time: 0,
    now: () => clock.time,
    sleep: async (ms: number) => {
      clock.time += ms;
    },
  };
  return clock;
}

const deferred = (): { promise: Promise<void>; resolve: () => void } => {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => {
    resolve = r;
  });
  return { promise, resolve };
};

describe('AiCallLimiter', () => {
  it('never runs more than maxConcurrent calls at once, and queues the rest', async () => {
    const limiter = new AiCallLimiter(2, 0, fakeClock());
    let running = 0;
    let peak = 0;
    const gates = [deferred(), deferred(), deferred(), deferred()];

    const runs = gates.map((gate) =>
      limiter.run(async () => {
        running += 1;
        peak = Math.max(peak, running);
        await gate.promise;
        running -= 1;
      }),
    );
    await new Promise((r) => setTimeout(r, 0));
    expect(running).toBe(2);

    gates.forEach((gate) => gate.resolve());
    await Promise.all(runs);
    expect(peak).toBe(2);
  });

  it('delays calls past the per-minute allowance until the window frees up', async () => {
    const clock = fakeClock();
    const limiter = new AiCallLimiter(10, 2, clock);
    const startedAt: number[] = [];

    for (let i = 0; i < 3; i++) await limiter.run(async () => startedAt.push(clock.time));

    expect(startedAt).toEqual([0, 0, 60_000]);
  });

  it('applies no per-minute cap when it is 0', async () => {
    const clock = fakeClock();
    const limiter = new AiCallLimiter(10, 0, clock);

    for (let i = 0; i < 50; i++) await limiter.run(async () => undefined);

    expect(clock.time).toBe(0);
  });

  it('frees its slot when a call throws, so later calls still run', async () => {
    const limiter = new AiCallLimiter(1, 0, fakeClock());

    await expect(
      limiter.run(async () => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    await expect(limiter.run(async () => 'ok')).resolves.toBe('ok');
  });
});
