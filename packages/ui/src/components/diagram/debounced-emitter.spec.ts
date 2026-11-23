import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDebouncedEmitter } from './debounced-emitter';

describe('createDebouncedEmitter', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('emits once after the delay', () => {
    const emit = vi.fn();
    const d = createDebouncedEmitter(800, emit);
    d.push('a');
    vi.advanceTimersByTime(799);
    expect(emit).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(emit).toHaveBeenCalledTimes(1);
    expect(emit).toHaveBeenCalledWith('a');
  });

  it('emits only the latest of repeated pushes', () => {
    const emit = vi.fn();
    const d = createDebouncedEmitter(800, emit);
    d.push('a');
    vi.advanceTimersByTime(500);
    d.push('b');
    vi.advanceTimersByTime(800);
    expect(emit).toHaveBeenCalledTimes(1);
    expect(emit).toHaveBeenCalledWith('b');
  });

  it('flush emits immediately and not again later', () => {
    const emit = vi.fn();
    const d = createDebouncedEmitter(800, emit);
    d.push('a');
    d.flush();
    expect(emit).toHaveBeenCalledTimes(1);
    expect(emit).toHaveBeenCalledWith('a');
    vi.advanceTimersByTime(2000);
    expect(emit).toHaveBeenCalledTimes(1);
  });

  it('flush with nothing pending emits nothing', () => {
    const emit = vi.fn();
    const d = createDebouncedEmitter(800, emit);
    d.flush();
    d.push('a');
    vi.advanceTimersByTime(800);
    d.flush();
    expect(emit).toHaveBeenCalledTimes(1);
  });

  it('cancel emits nothing', () => {
    const emit = vi.fn();
    const d = createDebouncedEmitter(800, emit);
    d.push('a');
    d.cancel();
    vi.advanceTimersByTime(2000);
    d.flush();
    expect(emit).not.toHaveBeenCalled();
  });
});
