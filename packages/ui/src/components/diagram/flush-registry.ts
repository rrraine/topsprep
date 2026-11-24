/** Something that hands over an edit still waiting in a debounce, right now. */
export type FlushFn = () => void;

export interface FlushRegistry {
  /** Adds a flush function; returns a function that removes it again. */
  register(flush: FlushFn): () => void;
  /** Calls every registered flush function once. */
  flushAll(): void;
}

/**
 * A small set of "flush now" callbacks. A screen with a debounced editor (the Mock Exam's diagram
 * canvas) registers its emitter's `flush` here so the screen can force the last edit out before it
 * submits — otherwise an edit made within the debounce window would be lost.
 */
export function createFlushRegistry(): FlushRegistry {
  const flushers = new Set<FlushFn>();
  return {
    register(flush) {
      flushers.add(flush);
      return () => {
        flushers.delete(flush);
      };
    },
    flushAll() {
      for (const flush of [...flushers]) flush();
    },
  };
}
