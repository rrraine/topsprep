'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { SchoolSuggestion } from '@topsprep/types';
import { useClickOutside } from '../../hooks/useClickOutside';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { ChevronDownIcon } from '../icons/ChevronDownIcon';

export interface PbSchoolSuggestInputProps {
  label?: string;
  placeholder?: string;
  maxLength?: number;
  /** Current display text — a picked suggestion's name, or free-typed fallback text. */
  value: string;
  onChange: (value: string) => void;
  /** Fires when a suggestion is picked (Tab/Enter/click) — the caller still gets the matching
   *  `onChange(option.name)` first, so `value` is already in sync by the time this fires. */
  onSelect: (option: SchoolSuggestion) => void;
  /** `GET /student/schools/suggest` (or equivalent) — debounced internally, so the caller can pass
   *  a plain fetch wrapper with no debounce of its own. Returns `[]` for a blank query. */
  onQuery: (query: string) => Promise<SchoolSuggestion[]>;
}

const DEBOUNCE_MS = 300;

/**
 * @description Pebble-styled school name field with a suggestion dropdown (onboarding step 3,
 * Account › Profile): debounces typing, calls `onQuery`, and lets Tab/Enter/click on a suggestion
 * autofill the field. Typing past the suggestions without picking one just keeps the typed text —
 * the "send it to the admin for review" fallback is a plain manual entry, not an error state.
 * Purely controlled; the parent owns `value` and whatever it resolves the pick/fallback into.
 */
export function PbSchoolSuggestInput({
  label,
  placeholder,
  maxLength,
  value,
  onChange,
  onSelect,
  onQuery,
}: PbSchoolSuggestInputProps): React.JSX.Element {
  const generatedId = useId();
  const [suggestions, setSuggestions] = useState<SchoolSuggestion[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const debouncedValue = useDebouncedValue(value, DEBOUNCE_MS);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // Guards against a slower, earlier query's response landing after a newer one and clobbering it.
  const latestRequestId = useRef(0);

  useClickOutside(rootRef, () => setIsOpen(false), isOpen);

  useEffect(() => {
    const requestId = ++latestRequestId.current;
    onQuery(debouncedValue)
      .then((result) => {
        if (latestRequestId.current !== requestId) return;
        setSuggestions(result);
        setHighlightedIndex(0);
      })
      .catch(() => {
        if (latestRequestId.current === requestId) setSuggestions([]);
      });
    // `onQuery` deliberately excluded — the caller is expected to pass a stable function;
    // including it would re-fire this effect (and the query) on every render otherwise.
  }, [debouncedValue]);

  function pick(option: SchoolSuggestion): void {
    onChange(option.name);
    onSelect(option);
    setIsOpen(false);
    inputRef.current?.focus();
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'ArrowDown' && !isOpen) {
      event.preventDefault();
      setIsOpen(true);
      return;
    }
    if (!isOpen || suggestions.length === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlightedIndex((index) => (index + 1) % suggestions.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlightedIndex((index) => (index - 1 + suggestions.length) % suggestions.length);
    } else if (event.key === 'Enter' || event.key === 'Tab') {
      const option = suggestions[highlightedIndex];
      if (!option) return;
      event.preventDefault();
      pick(option);
    } else if (event.key === 'Escape') {
      setIsOpen(false);
    }
  }

  // Shown once the lookup for the current text has settled and none of its results is that exact
  // name — a passive notice, not a button: the typed text is already what gets used.
  const typed = value.trim();
  const showNotListedHint =
    typed.length > 0 &&
    debouncedValue === value &&
    !suggestions.some((option) => option.name.toLowerCase() === typed.toLowerCase());

  return (
    <div ref={rootRef} className="relative">
      {label ? (
        <label
          htmlFor={generatedId}
          className="mb-1.5 block pl-3.5 text-[12px] font-semibold text-pb-ink"
        >
          {label}
        </label>
      ) : null}
      <div className="relative">
        <input
          ref={inputRef}
          id={generatedId}
          role="combobox"
          aria-expanded={isOpen}
          aria-autocomplete="list"
          autoComplete="organization"
          placeholder={placeholder}
          maxLength={maxLength}
          value={value}
          onChange={(event) => {
            onChange(event.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          // `focus` doesn't re-fire on an already-focused input (after Escape or a pick), so a
          // click reopens the list too; otherwise it stays shut until the student tabs away.
          onClick={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          className="h-12 w-full rounded-full border border-pb-border bg-pb-surface pr-11 pl-[22px] text-[13px] text-pb-ink transition-colors duration-200 placeholder:text-pb-faint focus:border-pb-ink"
        />
        <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-4 size-3 -translate-y-1/2 text-pb-muted" />
        {isOpen && suggestions.length > 0 ? (
          <ul
            role="listbox"
            className="absolute top-[calc(100%+6px)] left-0 z-20 max-h-56 w-full overflow-y-auto rounded-2xl border border-pb-border bg-pb-surface py-1.5 shadow-lg"
          >
            {suggestions.map((option, index) => (
              <li key={option.id} role="option" aria-selected={index === highlightedIndex}>
                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => pick(option)}
                  onMouseEnter={() => setHighlightedIndex(index)}
                  className={`w-full px-4 py-2 text-left text-[13px] text-pb-ink ${
                    index === highlightedIndex ? 'bg-pb-surface-2' : ''
                  }`}
                >
                  {option.name}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      {showNotListedHint ? (
        <p className="mt-1.5 pl-3.5 text-[12px] text-pb-muted">
          Not in the list? We&apos;ll use &ldquo;{value.trim()}&rdquo; and send it to an admin for
          review.
        </p>
      ) : null}
    </div>
  );
}
