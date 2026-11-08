import { useEffect, useState } from 'react';

/**
 * @description Returns `value`, delayed until it's stopped changing for `delayMs` — the School
 * suggest input's search-as-you-type debounce. Unlike the manual `setTimeout`/`clearTimeout` ref
 * used for practice-screen autosave (that one fires a side effect once; this one tracks a value
 * over time), so a small reusable hook pays for itself here.
 * @param value - The latest (undebounced) value, e.g. an input's current text.
 * @param delayMs - How long `value` must stay unchanged before this hook's return value catches up.
 */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timeout = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timeout);
  }, [value, delayMs]);

  return debounced;
}
