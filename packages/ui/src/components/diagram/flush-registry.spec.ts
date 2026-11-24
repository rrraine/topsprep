import { describe, expect, it, vi } from 'vitest';
import { createDebouncedEmitter } from './debounced-emitter';
import { createFlushRegistry } from './flush-registry';

describe('createFlushRegistry', () => {
  it('calls every registered flusher', () => {
    const registry = createFlushRegistry();
    const a = vi.fn();
    const b = vi.fn();
    registry.register(a);
    registry.register(b);
    registry.flushAll();
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).toHaveBeenCalledTimes(1);
  });

  it('stops calling a flusher once it is unregistered', () => {
    const registry = createFlushRegistry();
    const a = vi.fn();
    const unregister = registry.register(a);
    unregister();
    registry.flushAll();
    expect(a).not.toHaveBeenCalled();
  });

  it('emits a still-pending canvas edit before a submit', () => {
    vi.useFakeTimers();
    const saved = vi.fn();
    const emitter = createDebouncedEmitter(800, saved);
    const registry = createFlushRegistry();
    registry.register(emitter.flush);

    emitter.push('<mxGraphModel/>');
    registry.flushAll();

    expect(saved).toHaveBeenCalledWith('<mxGraphModel/>');
    vi.advanceTimersByTime(1000);
    expect(saved).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});
