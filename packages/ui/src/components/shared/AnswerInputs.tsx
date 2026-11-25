'use client';

import { decodeSubAnswers, encodeSubAnswers, type FreeTextValidationError } from '@topsprep/types';
import { useEffect, useRef, useState } from 'react';
import { CheckIcon } from '../icons/CheckIcon';
import { CircleCheckIcon } from '../icons/CircleCheckIcon';
import { WarningIcon } from '../icons/WarningIcon';
import { XIcon } from '../icons/XIcon';
import { MarkdownText } from './MarkdownText';

// Re-exported so existing importers (`ShortAnswerPractice`, `MockExamQuestionPanels`) don't need
// to reach into `@topsprep/types` directly — the encode/decode convention itself now lives there
// so the server (deterministic length validation) reads the exact same shape.
export { decodeSubAnswers, encodeSubAnswers };

// --- Several short answers (A, B, C …) ---------------------------------------------------------

/** Splits a saved several-answers value (one answer per line) into exactly `count` blanks. */
export function splitBlanks(value: string, count: number): string[] {
  const lines = value.split('\n');
  return Array.from({ length: count }, (_, index) => lines[index] ?? '');
}

/** Joins the blanks back into the saved value (one answer per line). */
export function joinBlanks(blanks: readonly string[]): string {
  return blanks.map((blank) => blank.replace(/\r?\n/g, ' ')).join('\n');
}

export interface ShortAnswerBlanksProps {
  /** How many separate answers the question asks for. */
  readonly count: number;
  /** The saved value — one answer per line. */
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly readOnly?: boolean;
  /** Font size for the inputs, e.g. from the exam's zoom control. */
  readonly fontSizePx?: number;
  /** Set by the caller after a blocked Submit click — colors that blank's border red and shows
   *  the matching label bottom-right inside it, same convention as `SubQuestionAnswer`. */
  readonly blockedErrors?: ReadonlyMap<number, FreeTextValidationError>;
  /** Set by the caller once the answer is graded — colors that blank green/red with a matching
   *  check/X icon, the same convention MCQ uses for its options. A blank with no entry here
   *  (left empty) gets no color. Takes precedence over `blockedErrors` once set, since grading
   *  only happens after any blocked-Submit state has cleared. */
  readonly correctness?: ReadonlyMap<number, boolean>;
}

/**
 * @description One labelled blank per answer — A [ ], B [ ], C [ ] — for a question that asks for
 * several answers. The value is a single newline-joined string, the same shape a single answer box
 * saves, so autosave, restore and grading don't change.
 */
export function ShortAnswerBlanks({
  count,
  value,
  onChange,
  readOnly = false,
  fontSizePx,
  blockedErrors,
  correctness,
}: ShortAnswerBlanksProps): React.JSX.Element {
  const blanks = splitBlanks(value, count);

  return (
    <div className="flex flex-col gap-2.5">
      {blanks.map((blank, index) => {
        const label = String.fromCharCode(65 + index);
        const error = blockedErrors?.get(index) ?? null;
        const isCorrect = correctness?.get(index) ?? null;
        return (
          <div key={label} className="flex items-center gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-pb-border-strong text-xs font-bold text-pb-faint">
              {label}
            </span>
            <div className="relative min-w-0 flex-1">
              <input
                type="text"
                aria-label={`Answer ${label}`}
                value={blank}
                onChange={(event) => {
                  const next = [...blanks];
                  next[index] = event.target.value;
                  onChange(joinBlanks(next));
                }}
                readOnly={readOnly}
                placeholder="Type your answer…"
                style={fontSizePx ? { fontSize: fontSizePx } : undefined}
                className={`w-full rounded-xl border px-4 py-2.5 text-sm outline-none transition-colors duration-150 placeholder:text-pb-faint ${
                  error
                    ? 'border-pb-red-600 bg-pb-surface text-pb-ink focus:border-pb-red-600'
                    : isCorrect === true
                      ? 'border-pb-green-300 bg-pb-choice font-medium text-pb-green-700'
                      : isCorrect === false
                        ? 'border-pb-red-300 bg-pb-red-50 font-medium text-pb-red-700'
                        : 'border-pb-border bg-pb-surface text-pb-ink focus:border-pb-ink'
                }`}
              />
              {error ? (
                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[10px] text-pb-faint">
                  {FREE_TEXT_ERROR_LABEL[error]}
                </span>
              ) : isCorrect === true ? (
                <CheckIcon className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-pb-green-700" />
              ) : isCorrect === false ? (
                <XIcon className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-pb-red-600" />
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// --- Sub-question prompts (the content bank's `///SUBQUESTIONS` block) -------------------------

const SUBQUESTIONS_MARKER = '///SUBQUESTIONS';
const SUB_PART_HEADER = /\/\/\/\((\d+)\)\s*\n?/g;

/** Splits a `Question.questionText` authored with the content bank's `///SUBQUESTIONS` block —
 *  the shared stem, then `///SUBQUESTIONS` on its own line, then one `///(1)`/`///(2)`… header
 *  per part — into that stem and each part's own statement. A prompt without the marker (every
 *  single-part question, and multi-part ones written before this convention) comes back as the
 *  stem whole with no parts; the caller falls back to showing it unsplit. */
export function splitSubQuestionPrompt(prompt: string): { stem: string; parts: string[] } {
  const markerIndex = prompt.indexOf(SUBQUESTIONS_MARKER);
  if (markerIndex === -1) return { stem: prompt, parts: [] };

  const stem = prompt.slice(0, markerIndex).trim();
  const block = prompt.slice(markerIndex + SUBQUESTIONS_MARKER.length);
  const headers = [...block.matchAll(SUB_PART_HEADER)];
  if (headers.length === 0) return { stem, parts: [] };

  const byIndex = new Map<number, string>();
  headers.forEach((header, position) => {
    const index = Number(header[1]) - 1;
    const start = header.index! + header[0].length;
    const end = position + 1 < headers.length ? headers[position + 1]!.index! : block.length;
    byIndex.set(index, block.slice(start, end).trim());
  });

  const parts = Array.from({ length: headers.length }, (_, index) => byIndex.get(index) ?? '');
  return { stem, parts };
}

// --- Sub-questions (Question 1 | Question 2 …) --------------------------------------------------
// `encodeSubAnswers`/`decodeSubAnswers` live in `@topsprep/types` (imported and re-exported
// above) — shared with the server's deterministic length validation.

/**
 * @description The red "(2 subquestions)" note. It belongs in the answering panel, directly above
 * the per-part tabs rendered by `SubQuestionAnswer`.
 */
export function SubQuestionNote({ count }: { count: number }): React.JSX.Element | null {
  if (count < 2) return null;
  return <p className="text-xs font-semibold text-pb-red-600">({count} subquestions)</p>;
}

/**
 * @description The sub-question statements ("Question 1 …", "Question 2 …") listed inside the main
 * question box, under the stem and Example, so the whole question reads in one place and the
 * answering panel below only holds the tabs and the text box. Renders nothing for a part list
 * without any text (multi-part questions authored without the `///SUBQUESTIONS` block).
 */
export function SubQuestionStatements({
  parts,
  fontSizePx,
}: {
  readonly parts: readonly string[];
  readonly fontSizePx?: number;
}): React.JSX.Element | null {
  if (!parts.some((part) => part.trim())) return null;
  return (
    <ol
      className="mt-6 flex flex-col gap-5 border-t border-pb-border pt-5"
      style={fontSizePx ? { fontSize: fontSizePx } : undefined}
    >
      {parts.map((part, index) => (
        <li key={index} className="flex flex-col gap-1.5">
          <span className="w-fit rounded-md bg-pb-surface-3 px-2 py-0.5 text-[11px] font-bold text-pb-ink">
            Question {index + 1}
          </span>
          <MarkdownText
            questionText
            text={part}
            className="text-[0.95em] leading-[1.7] text-pb-ink [&_p]:whitespace-pre-line"
          />
        </li>
      ))}
    </ol>
  );
}

/** Bottom-right, inside-the-textarea label shown for a part the deterministic gate blocked —
 *  exported so the single-textarea case (`ShortAnswerPractice`, no sub-questions) shows the same
 *  wording. */
export const FREE_TEXT_ERROR_LABEL: Record<FreeTextValidationError, string> = {
  empty: 'Empty',
  'too-short': 'Too small input',
};

export interface SubQuestionAnswerProps {
  /** How many parts the question has (2 or more). */
  readonly count: number;
  /** What the whole question is worth — shown split evenly across the parts. */
  readonly totalPoints?: number;
  /** The saved value, in the shape `encodeSubAnswers` writes. */
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly readOnly?: boolean;
  readonly fontSizePx?: number;
  /** Prefix for element ids, so two on one page don't clash. */
  readonly idPrefix?: string;
  /** Set by the caller after a blocked Submit click (`validateFreeTextResponse`'s failing parts)
   *  — colors that part's tab and textarea border red and shows the matching label bottom-right
   *  inside the textarea. Jumps the open tab to the first blocked part whenever this changes. */
  readonly blockedErrors?: ReadonlyMap<number, FreeTextValidationError>;
  /** Live, pre-grading signal from `validateFreeTextResponse` — `true` once that part's current
   *  draft clears the word/char floor (Description/Critical Thinking only; Short Answer has no
   *  such floor and omits this). Colors the tab and textarea border the same light transparent
   *  green `ShortAnswerBlanks`/MCQ use for a correct answer — a part with *some* text that hasn't
   *  cleared the floor yet gets no color at all, so the green only ever means "long enough", never
   *  just "non-empty". Overridden by `blockedErrors`/`ungraded`/`gradedByIndex`, which all reflect
   *  a later stage than this. */
  readonly validByIndex?: ReadonlyMap<number, boolean> | null;
  /** Set once the item is graded (including a revealed-before-grading miss) — one entry per part,
   *  keyed by its 0-based index: `true` on that part's own non-zero score, `false` on exactly 0
   *  (or an empty/skipped part). Each tab (and the open textarea's border) colors off its *own*
   *  entry, not the whole item's total — same MCQ-style transparent green/red convention as the
   *  single-box case, and the same "partial credit never reads as a flat miss" rule as the
   *  session's per-question dot status, just applied per part instead of per item. A part with no
   *  entry (not yet graded) falls back to `validByIndex`/plain styling. */
  readonly gradedByIndex?: ReadonlyMap<number, boolean> | null;
  /** Set once the whole item comes back `ungraded` (the AI rubric call itself failed, not a
   *  scored miss) — every tab and the open textarea border turn amber (still transparent, same
   *  convention as the green/red tones) instead of red, and the warning icon replaces the
   *  check/X, since this isn't a verdict on the student's answer. Takes precedence over
   *  `gradedByIndex`. */
  readonly ungraded?: boolean;
}

/**
 * @description The answer area for a question with sub-questions: "Question 1 | Question 2 …" tabs,
 * each showing a checkmark once that part has an answer and, once graded, a green check or red
 * x for correct/wrong — otherwise no icon. One answer box for the open part (that part's own
 * statement is shown by `SubQuestionStatements` in the main question box). All parts save
 * together in one string via `encodeSubAnswers`.
 */
export function SubQuestionAnswer({
  count,
  totalPoints,
  value,
  onChange,
  readOnly = false,
  fontSizePx,
  idPrefix = 'sub',
  blockedErrors,
  validByIndex = null,
  gradedByIndex = null,
  ungraded = false,
}: SubQuestionAnswerProps): React.JSX.Element {
  const [active, setActive] = useState(0);
  const parts = decodeSubAnswers(value, count);
  const partPoints =
    totalPoints && totalPoints > 0 ? Math.round((totalPoints / count) * 100) / 100 : null;
  const activeError = blockedErrors?.get(active) ?? null;
  const activeGraded = gradedByIndex?.get(active) ?? null;
  const activeGradedMiss = !activeError && !ungraded && activeGraded === false;
  const activeGradedHit = !activeError && !ungraded && activeGraded === true;
  const activeUngraded = !activeError && ungraded;
  // Live "looks acceptable" hint (`validByIndex`, Description/Critical Thinking only) — only
  // shown once the part is otherwise untouched by blocking/grading, same precedence as `validLive`
  // in the tab loop below.
  const activeValid =
    !activeError &&
    !activeUngraded &&
    !activeGradedMiss &&
    !activeGradedHit &&
    activeGraded === null
      ? (validByIndex?.get(active) ?? false)
      : false;

  // A fresh blocked-Submit attempt should put the first affected part in view, not whichever tab
  // happened to be open — but only once, right when the block first appears. `errorsByIndex` is
  // rebuilt fresh (new Map) on every keystroke while `attemptedBlockedSubmit` stays true, live off
  // the current draft, so without this latch the effect would re-fire on every keystroke: fixing
  // the open part's own error removes it from `blockedErrors`, which used to read as "the student
  // left the blocked part" and bounce focus straight to whichever other part is still blocked —
  // fighting the student out of the field they're actively typing in. `wasBlocked` only remembers
  // whether *some* part was blocked last render, so the jump fires once per blocked-Submit attempt
  // (the false → true edge) and never again while the student works through fixing the rest.
  const wasBlocked = useRef(false);
  useEffect(() => {
    const hasErrors = Boolean(blockedErrors && blockedErrors.size > 0);
    if (hasErrors && !wasBlocked.current) {
      setActive(Math.min(...blockedErrors!.keys()));
    }
    wasBlocked.current = hasErrors;
  }, [blockedErrors]);

  return (
    <div className="flex flex-col gap-3">
      <div role="tablist" aria-label="Sub-questions" className="flex flex-wrap gap-1.5">
        {parts.map((part, index) => {
          const selected = index === active;
          const blocked = blockedErrors?.has(index) ?? false;
          const partGraded = ungraded ? null : (gradedByIndex?.get(index) ?? null);
          const gradedMiss = partGraded === false;
          const gradedHit = !gradedMiss && partGraded === true;
          // Live "looks acceptable" hint (`validByIndex`, Description/Critical Thinking only) —
          // only shown once the part is otherwise untouched by blocking/grading, same precedence
          // as `activeValid` above.
          const validLive =
            !blocked && !ungraded && partGraded === null && (validByIndex?.get(index) ?? false);
          // A blocked part overrides every other tone — it needs attention regardless of whether
          // it has text or is the open tab, but (like `validLive`) only ever reflects "does this
          // look acceptable right now", not a verdict, so it gets the same transparent red tone as
          // a graded miss rather than a solid fill — and only ever appears after a blocked Submit
          // click set `blockedErrors` (never while the student is still typing). Once graded, each
          // tab colors off its own part's score (`gradedByIndex`), not the whole item's total —
          // MCQ's transparent green/red convention, same as the single-box case. An `ungraded`
          // item (the AI call itself failed) overrides every tab to the same transparent amber
          // tone instead — it's not a verdict on the answer, so it never reads red/green. A part
          // that merely has *some* text typed gets no color at all — green only ever means the
          // draft already clears the word/char floor (`validLive`) or is graded correct
          // (`gradedHit`), never just "non-empty".
          const tone = blocked
            ? 'border-pb-red-300 bg-pb-red-50 text-pb-red-700'
            : ungraded
              ? 'border-pb-amber-700 bg-pb-amber-100 text-pb-amber-700'
              : gradedMiss
                ? 'border-pb-red-300 bg-pb-red-50 text-pb-red-700'
                : gradedHit || validLive
                  ? 'border-pb-green-300 bg-pb-choice text-pb-green-700'
                  : selected
                    ? 'border-pb-disabled bg-pb-disabled text-pb-ink'
                    : 'border-pb-border bg-pb-surface text-pb-ink hover:border-pb-ink hover:bg-pb-surface-2';
          return (
            <button
              key={index}
              type="button"
              role="tab"
              id={`${idPrefix}-tab-${index}`}
              aria-selected={selected}
              aria-controls={`${idPrefix}-panel`}
              onClick={() => setActive(index)}
              className={`flex h-9 cursor-pointer items-center gap-2 rounded-lg border px-4 text-xs font-semibold transition-colors duration-150 ${tone}`}
            >
              Question {index + 1}
              {ungraded && !blocked ? (
                <WarningIcon className="size-3 shrink-0 text-pb-amber-700" />
              ) : gradedHit ? (
                <CheckIcon className="size-3 shrink-0 text-pb-green-700" />
              ) : gradedMiss ? (
                <XIcon className="size-3 shrink-0 text-pb-red-600" />
              ) : validLive ? (
                <CheckIcon className="size-3 shrink-0 text-pb-green-700" />
              ) : null}
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`${idPrefix}-panel`}
        aria-labelledby={`${idPrefix}-tab-${active}`}
        className="flex flex-col gap-2"
      >
        <div className="relative">
          <textarea
            id={`${idPrefix}-answer`}
            aria-label={`Question ${active + 1}${partPoints ? ` (${partPoints} points)` : ''}`}
            value={parts[active] ?? ''}
            onChange={(event) => {
              const next = [...parts];
              next[active] = event.target.value;
              onChange(encodeSubAnswers(next));
            }}
            readOnly={readOnly}
            placeholder="Write your answer here..."
            rows={6}
            style={fontSizePx ? { fontSize: fontSizePx } : undefined}
            className={`min-h-[160px] w-full resize-y rounded-xl border px-4 py-3 text-sm leading-[1.6] outline-none transition-colors duration-150 placeholder:text-pb-faint ${
              activeError
                ? 'border-pb-red-600 bg-pb-surface text-pb-ink focus:border-pb-red-600'
                : activeUngraded
                  ? 'border-pb-amber-700 bg-pb-amber-100 font-medium text-pb-amber-700'
                  : activeGradedHit
                    ? 'border-pb-green-300 bg-pb-choice font-medium text-pb-green-700'
                    : activeGradedMiss
                      ? 'border-pb-red-300 bg-pb-red-50 font-medium text-pb-red-700'
                      : activeValid
                        ? 'border-pb-green-300 bg-pb-surface text-pb-ink focus:border-pb-green-300'
                        : 'border-pb-border bg-pb-surface text-pb-ink focus:border-pb-ink'
            }`}
          />
          {activeError ? (
            <span className="pointer-events-none absolute bottom-2 right-2.5 text-[10px] text-pb-faint">
              {FREE_TEXT_ERROR_LABEL[activeError]}
            </span>
          ) : activeUngraded ? (
            <WarningIcon className="pointer-events-none absolute top-2.5 right-2.5 size-4 text-pb-amber-700" />
          ) : activeGradedHit ? (
            <CheckIcon className="pointer-events-none absolute top-2.5 right-2.5 size-4 text-pb-green-700" />
          ) : activeGradedMiss ? (
            <XIcon className="pointer-events-none absolute top-2.5 right-2.5 size-4 text-pb-red-600" />
          ) : parts[active]?.trim() ? (
            <CircleCheckIcon className="pointer-events-none absolute top-2.5 right-2.5 size-4 text-pb-green-700" />
          ) : null}
        </div>
      </div>
    </div>
  );
}
