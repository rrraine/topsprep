'use client';

import { useId, useRef, useState } from 'react';
import { PH_REGIONS, phRegionLabel } from '@topsprep/types';
import { useClickOutside } from '../../hooks/useClickOutside';
import { ChevronDownIcon } from '../icons/ChevronDownIcon';

export interface PbRegionSuggestInputProps {
  label?: string;
  placeholder?: string;
  /** A `PH_REGIONS` code, or blank when nothing is picked. */
  value: string;
  /** Fires with a region code on pick, or `''` when the student clears the field. */
  onChange: (code: string) => void;
}

/**
 * @description Pebble-styled region field that is both a dropdown and a type-ahead (onboarding
 * step 3): focusing it lists every `PH_REGIONS` entry, and typing narrows the list by label or
 * code. Only a picked region is ever stored — leaving the field with text that doesn't match a
 * pick snaps back to the last pick (or blank), so `value` is always a valid code or `''`.
 * Mirrors `PbSchoolSuggestInput`'s look so the two fields line up.
 * @param props - Label, placeholder, and the controlled region code with its change handler.
 */
export function PbRegionSuggestInput({
  label,
  placeholder,
  value,
  onChange,
}: PbRegionSuggestInputProps): React.JSX.Element {
  const generatedId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  // Null while the field just mirrors the picked region; a string while the student is typing.
  const [query, setQuery] = useState<string | null>(null);

  const pickedLabel = phRegionLabel(value) ?? '';
  const inputText = query ?? pickedLabel;
  const needle = (query ?? '').trim().toLowerCase();
  const matches = PH_REGIONS.filter(
    (region) =>
      needle === '' ||
      region.label.toLowerCase().includes(needle) ||
      region.code.toLowerCase().includes(needle),
  );

  function close(): void {
    setIsOpen(false);
    // Drop unmatched typing so the field never shows text that isn't a stored region.
    setQuery(null);
  }

  useClickOutside(rootRef, close, isOpen);

  function pick(code: string): void {
    onChange(code);
    setQuery(null);
    setIsOpen(false);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        return;
      }
      if (matches.length === 0) return;
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setHighlightedIndex((index) => (index + step + matches.length) % matches.length);
    } else if (event.key === 'Enter' && isOpen) {
      // Never let Enter bubble to a host's "continue" while the list is open.
      event.preventDefault();
      const option = matches[highlightedIndex];
      if (option) pick(option.code);
    } else if (event.key === 'Escape') {
      close();
    } else if (event.key === 'Tab') {
      close();
    }
  }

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
          id={generatedId}
          role="combobox"
          aria-expanded={isOpen}
          aria-autocomplete="list"
          autoComplete="off"
          placeholder={placeholder}
          value={inputText}
          onChange={(event) => {
            setQuery(event.target.value);
            setHighlightedIndex(0);
            setIsOpen(true);
            // Clearing the text clears the stored region; partial typing keeps the last pick
            // until a new one is made or the field is left (then it snaps back).
            if (event.target.value === '') onChange('');
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          className="h-12 w-full rounded-full border border-pb-border bg-pb-surface pr-11 pl-[22px] text-[13px] text-pb-ink transition-colors duration-200 placeholder:text-pb-faint focus:border-pb-ink"
        />
        <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-4 size-3 -translate-y-1/2 text-pb-muted" />
      </div>
      {isOpen ? (
        <ul
          role="listbox"
          className="absolute top-[calc(100%+6px)] left-0 z-20 max-h-56 w-full overflow-y-auto rounded-2xl border border-pb-border bg-pb-surface py-1.5 shadow-lg"
        >
          {matches.length === 0 ? (
            <li className="px-4 py-2 text-[13px] text-pb-muted">No matching region</li>
          ) : (
            matches.map((region, index) => (
              <li key={region.code} role="option" aria-selected={region.code === value}>
                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => pick(region.code)}
                  onMouseEnter={() => setHighlightedIndex(index)}
                  className={`w-full px-4 py-2 text-left text-[13px] text-pb-ink ${
                    index === highlightedIndex ? 'bg-pb-surface-2' : ''
                  } ${region.code === value ? 'font-semibold' : ''}`}
                >
                  {region.label}
                </button>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}
