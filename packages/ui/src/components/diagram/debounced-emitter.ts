export interface DebouncedEmitter {
  /** Remembers `value` as the pending one and (re)starts the delay. */
  push(value: string): void;
  /** Emits the pending value right now (once), if there is one. */
  flush(): void;
  /** Drops the pending value without emitting. */
  cancel(): void;
}

/**
 * Trailing-edge debounce that remembers the pending value, so it can be flushed (e.g. when the
 * canvas unmounts) instead of lost. Emits at most once per pending value.
 */
export function createDebouncedEmitter(
  delayMs: number,
  emit: (value: string) => void,
): DebouncedEmitter {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: string | undefined;

  function cancel(): void {
    clearTimeout(timer);
    timer = undefined;
    pending = undefined;
  }

  function flush(): void {
    if (pending === undefined) return;
    const value = pending;
    cancel();
    emit(value);
  }

  function push(value: string): void {
    clearTimeout(timer);
    pending = value;
    timer = setTimeout(flush, delayMs);
  }

  return { push, flush, cancel };
}
