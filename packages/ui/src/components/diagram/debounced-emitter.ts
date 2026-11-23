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
  /** Told `true` when an edit starts waiting and `false` once it is emitted or dropped — lets a
   *  parent hold its Save button while the last edit is still in flight. */
  onPendingChange?: (pending: boolean) => void,
): DebouncedEmitter {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: string | undefined;

  function cancel(): void {
    clearTimeout(timer);
    timer = undefined;
    const hadPending = pending !== undefined;
    pending = undefined;
    if (hadPending) onPendingChange?.(false);
  }

  function flush(): void {
    if (pending === undefined) return;
    const value = pending;
    clearTimeout(timer);
    timer = undefined;
    pending = undefined;
    // Value first, then "not pending", so a parent that re-enables Save already holds the XML.
    emit(value);
    onPendingChange?.(false);
  }

  function push(value: string): void {
    clearTimeout(timer);
    const wasPending = pending !== undefined;
    pending = value;
    timer = setTimeout(flush, delayMs);
    if (!wasPending) onPendingChange?.(true);
  }

  return { push, flush, cancel };
}
