import type {
  IdentificationContentData,
  ShortAnswerConcept,
  ShortAnswerMisconception,
  ShortAnswerModelAnswer,
  ShortAnswerReason,
  ShortAnswerTermMatch,
  WrittenContentData,
} from '@topsprep/types';
import { PlusIcon } from '../icons/PlusIcon';
import { XIcon } from '../icons/XIcon';

const MAX_ALIASES = 7;
const MIN_MODEL_ANSWERS = 1;
const MIN_CONCEPTS = 1;

export function createBlankIdentification(): IdentificationContentData {
  return { subtype: 'IDENTIFICATION', requiredCount: 1, answers: [createBlankModelAnswer(1)] };
}

export function createBlankWritten(): WrittenContentData {
  return {
    subtype: 'WRITTEN',
    referenceAnswer: '',
    requiredCount: 1,
    aliasMap: {},
    neutral: [],
    concepts: [createBlankConcept(1)],
    reasons: [],
    misconceptions: [],
  };
}

function createBlankModelAnswer(id: number): ShortAnswerModelAnswer {
  return { id, text: '', aliases: [] };
}

function createBlankConcept(id: number): ShortAnswerConcept {
  return { id, label: '', type: 'pair', terms: ['', ''] };
}

function createBlankReason(id: number): ShortAnswerReason {
  return { id, label: '', terms: [] };
}

function createBlankMisconception(id: string): ShortAnswerMisconception {
  return { id, penalty: 1, type: 'pair', terms: ['', ''] };
}

function nextId(ids: number[]): number {
  return (ids.at(-1) ?? 0) + 1;
}

/** A model answer needs text; each of its aliases (once non-empty) must be unique across every
 *  other model answer in the same question — "an alias can't belong to two model answers." */
export function isIdentificationValid(data: IdentificationContentData): boolean {
  const filledAnswers = data.answers.filter((answer) => answer.text.trim().length > 0);
  if (filledAnswers.length < MIN_MODEL_ANSWERS) return false;
  if (data.requiredCount < 1 || data.requiredCount > filledAnswers.length) return false;

  const seenAliases = new Set<string>();
  for (const answer of filledAnswers) {
    for (const alias of answer.aliases) {
      const normalized = alias.trim().toLowerCase();
      if (normalized.length === 0) continue;
      if (seenAliases.has(normalized)) return false;
      seenAliases.add(normalized);
    }
  }
  return true;
}

function isTermMatchFilled(match: ShortAnswerTermMatch): boolean {
  return match.type === 'pair'
    ? match.terms.every((term) => term.trim().length > 0)
    : match.pairs.some((pair) => pair.every((term) => term.trim().length > 0));
}

/** A Written item needs a reference answer and at least one fully-specified concept; requiredCount
 *  must be reachable within however many concepts are actually filled in. */
export function isWrittenValid(data: WrittenContentData): boolean {
  const filledConcepts = data.concepts.filter(
    (concept) => concept.label.trim().length > 0 && isTermMatchFilled(concept),
  );
  return (
    data.referenceAnswer.trim().length > 0 &&
    filledConcepts.length >= MIN_CONCEPTS &&
    data.requiredCount >= 1 &&
    data.requiredCount <= filledConcepts.length
  );
}

function NumberField({
  label,
  value,
  onChange,
  min = 0,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
}): React.JSX.Element {
  return (
    <label className="flex items-center gap-2">
      <span className="text-xs font-semibold text-[#4a5565]">{label}</span>
      <input
        type="number"
        min={min}
        value={value}
        onChange={(event) => onChange(Number(event.target.value) || min)}
        className="h-[29px] w-14 rounded-lg border border-[#e5e7eb] px-2 text-center text-sm text-[#111827] focus:outline-none"
      />
    </label>
  );
}

/** Add/remove list of plain strings — used for a model answer's aliases and a Written item's
 *  neutral words. `max` disables "Add" once reached (aliases cap at 7; neutral words are
 *  unbounded). */
function TagListEditor({
  values,
  onChange,
  placeholder,
  max,
}: {
  values: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
  max?: number;
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1.5">
      {values.map((value, index) => (
        <div key={index} className="flex items-center gap-1.5">
          <input
            type="text"
            value={value}
            onChange={(event) =>
              onChange(values.map((v, i) => (i === index ? event.target.value : v)))
            }
            placeholder={placeholder}
            className="h-[29px] flex-1 rounded-lg border border-[#e5e7eb] px-2.5 text-xs text-[#111827] placeholder:text-[#d1d5dc] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => onChange(values.filter((_, i) => i !== index))}
            aria-label="Remove"
            className="flex size-6 shrink-0 items-center justify-center rounded text-[#99a1af] hover:bg-[#f3f4f6]"
          >
            <XIcon className="size-3" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...values, ''])}
        disabled={max !== undefined && values.length >= max}
        className="flex w-fit items-center gap-1.5 text-xs font-semibold text-[#c9940a] hover:underline disabled:cursor-not-allowed disabled:opacity-40 disabled:no-underline"
      >
        <PlusIcon className="size-3" />
        Add
      </button>
    </div>
  );
}

/** Editor for `Record<string, string>` — the Written item's phrase-→-canonical-word alias map. */
function KeyValueListEditor({
  value,
  onChange,
}: {
  value: Record<string, string>;
  onChange: (value: Record<string, string>) => void;
}): React.JSX.Element {
  const rows = Object.entries(value);

  function updateRow(index: number, key: string, val: string): void {
    const next = rows.map((row, i) => (i === index ? ([key, val] as [string, string]) : row));
    onChange(Object.fromEntries(next));
  }

  function removeRow(index: number): void {
    onChange(Object.fromEntries(rows.filter((_, i) => i !== index)));
  }

  return (
    <div className="flex flex-col gap-1.5">
      {rows.map(([key, val], index) => (
        <div key={index} className="flex items-center gap-1.5">
          <input
            type="text"
            value={key}
            onChange={(event) => updateRow(index, event.target.value, val)}
            placeholder="phrase (e.g. last in first out)"
            className="h-[29px] flex-1 rounded-lg border border-[#e5e7eb] px-2.5 text-xs text-[#111827] placeholder:text-[#d1d5dc] focus:outline-none"
          />
          <span className="text-xs text-[#99a1af]">→</span>
          <input
            type="text"
            value={val}
            onChange={(event) => updateRow(index, key, event.target.value)}
            placeholder="canonical word (e.g. lifo)"
            className="h-[29px] flex-1 rounded-lg border border-[#e5e7eb] px-2.5 text-xs text-[#111827] placeholder:text-[#d1d5dc] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => removeRow(index)}
            aria-label="Remove"
            className="flex size-6 shrink-0 items-center justify-center rounded text-[#99a1af] hover:bg-[#f3f4f6]"
          >
            <XIcon className="size-3" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange({ ...value, '': '' })}
        // Backed by a Record, so a second blank row would collide with (and silently replace) the
        // first under the same "" key — name the pending row before adding another.
        disabled={rows.some(([key]) => key.trim().length === 0)}
        className="flex w-fit items-center gap-1.5 text-xs font-semibold text-[#c9940a] hover:underline disabled:cursor-not-allowed disabled:opacity-40 disabled:no-underline"
      >
        <PlusIcon className="size-3" />
        Add
      </button>
    </div>
  );
}

/**
 * @description Editor for a `ShortAnswerTermMatch` — a fixed word pair, or any one of several
 * equivalent pairs. Shared by Concepts and Misconceptions, since both match the same way.
 */
function TermMatchEditor({
  value,
  onChange,
}: {
  value: ShortAnswerTermMatch;
  onChange: (value: ShortAnswerTermMatch) => void;
}): React.JSX.Element {
  function setType(type: ShortAnswerTermMatch['type']): void {
    if (type === value.type) return;
    onChange(
      type === 'pair' ? { type: 'pair', terms: ['', ''] } : { type: 'anyPair', pairs: [['', '']] },
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex w-fit overflow-hidden rounded-lg border border-[#e5e7eb]">
        {(['pair', 'anyPair'] as const).map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => setType(type)}
            className={`px-2.5 py-1 text-xs font-medium ${
              value.type === type
                ? 'bg-[#f5b731] text-[#101828]'
                : 'text-[#6a7282] hover:bg-[#f9fafb]'
            }`}
          >
            {type === 'pair' ? 'Pair' : 'Any Pair'}
          </button>
        ))}
      </div>

      {value.type === 'pair' ? (
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={value.terms[0]}
            onChange={(event) =>
              onChange({ type: 'pair', terms: [event.target.value, value.terms[1]] })
            }
            placeholder="word 1"
            className="h-[29px] flex-1 rounded-lg border border-[#e5e7eb] px-2.5 text-xs text-[#111827] placeholder:text-[#d1d5dc] focus:outline-none"
          />
          <span className="text-xs text-[#99a1af]">+</span>
          <input
            type="text"
            value={value.terms[1]}
            onChange={(event) =>
              onChange({ type: 'pair', terms: [value.terms[0], event.target.value] })
            }
            placeholder="word 2"
            className="h-[29px] flex-1 rounded-lg border border-[#e5e7eb] px-2.5 text-xs text-[#111827] placeholder:text-[#d1d5dc] focus:outline-none"
          />
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          {value.pairs.map((pair, index) => (
            <div key={index} className="flex items-center gap-2">
              <input
                type="text"
                value={pair[0]}
                onChange={(event) =>
                  onChange({
                    type: 'anyPair',
                    pairs: value.pairs.map((p, i) =>
                      i === index ? ([event.target.value, p[1]] as [string, string]) : p,
                    ),
                  })
                }
                placeholder="word 1"
                className="h-[29px] flex-1 rounded-lg border border-[#e5e7eb] px-2.5 text-xs text-[#111827] placeholder:text-[#d1d5dc] focus:outline-none"
              />
              <span className="text-xs text-[#99a1af]">+</span>
              <input
                type="text"
                value={pair[1]}
                onChange={(event) =>
                  onChange({
                    type: 'anyPair',
                    pairs: value.pairs.map((p, i) =>
                      i === index ? ([p[0], event.target.value] as [string, string]) : p,
                    ),
                  })
                }
                placeholder="word 2"
                className="h-[29px] flex-1 rounded-lg border border-[#e5e7eb] px-2.5 text-xs text-[#111827] placeholder:text-[#d1d5dc] focus:outline-none"
              />
              <button
                type="button"
                onClick={() =>
                  onChange({ type: 'anyPair', pairs: value.pairs.filter((_, i) => i !== index) })
                }
                disabled={value.pairs.length <= 1}
                aria-label="Remove pair"
                className="flex size-6 shrink-0 items-center justify-center rounded text-[#99a1af] hover:bg-[#f3f4f6] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <XIcon className="size-3" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => onChange({ type: 'anyPair', pairs: [...value.pairs, ['', '']] })}
            className="flex w-fit items-center gap-1.5 text-xs font-semibold text-[#c9940a] hover:underline"
          >
            <PlusIcon className="size-3" />
            Add pair
          </button>
        </div>
      )}
    </div>
  );
}

export interface IdentificationEditorProps {
  value: IdentificationContentData;
  onChange: (value: IdentificationContentData) => void;
}

/**
 * @description Type A (Identification) authoring form: a list of model answers, each with its
 * 0–7 true-synonym aliases, plus the Required Count the student must match for full credit.
 */
export function IdentificationEditor({
  value,
  onChange,
}: IdentificationEditorProps): React.JSX.Element {
  function updateAnswer(id: number, patch: Partial<ShortAnswerModelAnswer>): void {
    onChange({
      ...value,
      answers: value.answers.map((answer) => (answer.id === id ? { ...answer, ...patch } : answer)),
    });
  }

  function addAnswer(): void {
    onChange({
      ...value,
      answers: [...value.answers, createBlankModelAnswer(nextId(value.answers.map((a) => a.id)))],
    });
  }

  function removeAnswer(id: number): void {
    const answers = value.answers.filter((answer) => answer.id !== id);
    onChange({
      ...value,
      answers,
      requiredCount: Math.min(value.requiredCount, Math.max(answers.length, 1)),
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <span className="text-xs font-semibold text-[#4a5565]">Model Answers</span>
        {value.answers.map((answer) => (
          <div key={answer.id} className="rounded-xl border border-[#e5e7eb] p-3">
            <div className="flex items-center gap-2">
              <span className="w-5 shrink-0 text-center text-xs font-semibold text-[#99a1af]">
                {answer.id}
              </span>
              <input
                type="text"
                value={answer.text}
                onChange={(event) => updateAnswer(answer.id, { text: event.target.value })}
                placeholder="Model answer (e.g. encapsulation)"
                className="h-[35px] flex-1 rounded-lg border border-[#e5e7eb] px-3 text-sm text-[#111827] placeholder:text-[#111827]/40 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => removeAnswer(answer.id)}
                disabled={value.answers.length <= MIN_MODEL_ANSWERS}
                aria-label="Remove model answer"
                className="flex size-6 shrink-0 items-center justify-center rounded text-[#99a1af] hover:bg-[#f3f4f6] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <XIcon className="size-3.5" />
              </button>
            </div>
            <div className="mt-2 pl-7">
              <span className="text-[10px] font-semibold tracking-wider text-[#99a1af] uppercase">
                Aliases (true synonyms only, up to {MAX_ALIASES})
              </span>
              <div className="mt-1.5">
                <TagListEditor
                  values={answer.aliases}
                  onChange={(aliases) => updateAnswer(answer.id, { aliases })}
                  placeholder="e.g. information hiding"
                  max={MAX_ALIASES}
                />
              </div>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={addAnswer}
          className="flex w-fit items-center gap-1.5 text-xs font-semibold text-[#c9940a] hover:underline"
        >
          <PlusIcon className="size-3" />
          Add model answer
        </button>
      </div>

      <NumberField
        label="Required Count (how many the student must give for full credit)"
        value={value.requiredCount}
        onChange={(requiredCount) => onChange({ ...value, requiredCount })}
        min={1}
      />
    </div>
  );
}

export interface WrittenEditorProps {
  value: WrittenContentData;
  onChange: (value: WrittenContentData) => void;
}

/**
 * @description Type B (Short Written Response) authoring form: reference answer, required
 * concepts (the ideas that must be present), accepted reasons for "because/so/since" clauses,
 * common misconceptions with penalties, a phrase alias map, and harmless neutral filler words.
 */
export function WrittenEditor({ value, onChange }: WrittenEditorProps): React.JSX.Element {
  function updateConcept(id: number, patch: Partial<ShortAnswerConcept>): void {
    onChange({
      ...value,
      concepts: value.concepts.map((concept) =>
        concept.id === id ? ({ ...concept, ...patch } as ShortAnswerConcept) : concept,
      ),
    });
  }

  function addConcept(): void {
    onChange({
      ...value,
      concepts: [...value.concepts, createBlankConcept(nextId(value.concepts.map((c) => c.id)))],
    });
  }

  function removeConcept(id: number): void {
    const concepts = value.concepts.filter((concept) => concept.id !== id);
    onChange({
      ...value,
      concepts,
      requiredCount: Math.min(value.requiredCount, Math.max(concepts.length, 1)),
    });
  }

  function updateReason(id: number, patch: Partial<ShortAnswerReason>): void {
    onChange({
      ...value,
      reasons: value.reasons.map((reason) => (reason.id === id ? { ...reason, ...patch } : reason)),
    });
  }

  function addReason(): void {
    onChange({
      ...value,
      reasons: [...value.reasons, createBlankReason(nextId(value.reasons.map((r) => r.id)))],
    });
  }

  function removeReason(id: number): void {
    onChange({ ...value, reasons: value.reasons.filter((reason) => reason.id !== id) });
  }

  function updateMisconception(id: string, patch: Partial<ShortAnswerMisconception>): void {
    onChange({
      ...value,
      misconceptions: value.misconceptions.map((misconception) =>
        misconception.id === id
          ? ({ ...misconception, ...patch } as ShortAnswerMisconception)
          : misconception,
      ),
    });
  }

  function addMisconception(): void {
    onChange({
      ...value,
      misconceptions: [
        ...value.misconceptions,
        createBlankMisconception(`M${value.misconceptions.length + 1}`),
      ],
    });
  }

  function removeMisconception(id: string): void {
    onChange({
      ...value,
      misconceptions: value.misconceptions.filter((misconception) => misconception.id !== id),
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <label className="flex w-full flex-col gap-1.5">
        <span className="text-xs font-semibold text-[#4a5565]">
          Reference Answer (shown to the student after grading)
        </span>
        <textarea
          value={value.referenceAnswer}
          onChange={(event) => onChange({ ...value, referenceAnswer: event.target.value })}
          rows={3}
          className="w-full resize-none rounded-lg border border-[#e5e7eb] px-3 py-2 text-sm text-[#111827] placeholder:text-[#111827]/40 focus:outline-none"
        />
      </label>

      <div className="flex flex-col gap-3">
        <span className="text-xs font-semibold text-[#4a5565]">
          Concepts (the required ideas — at least one)
        </span>
        {value.concepts.map((concept) => (
          <div
            key={concept.id}
            className="flex flex-col gap-2 rounded-xl border border-[#e5e7eb] p-3"
          >
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={concept.label}
                onChange={(event) => updateConcept(concept.id, { label: event.target.value })}
                placeholder="Label (e.g. stack is LIFO)"
                className="h-[35px] flex-1 rounded-lg border border-[#e5e7eb] px-3 text-sm text-[#111827] placeholder:text-[#111827]/40 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => removeConcept(concept.id)}
                disabled={value.concepts.length <= MIN_CONCEPTS}
                aria-label="Remove concept"
                className="flex size-6 shrink-0 items-center justify-center rounded text-[#99a1af] hover:bg-[#f3f4f6] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <XIcon className="size-3.5" />
              </button>
            </div>
            <TermMatchEditor
              value={concept}
              onChange={(match) => updateConcept(concept.id, match)}
            />
          </div>
        ))}
        <button
          type="button"
          onClick={addConcept}
          className="flex w-fit items-center gap-1.5 text-xs font-semibold text-[#c9940a] hover:underline"
        >
          <PlusIcon className="size-3" />
          Add concept
        </button>
      </div>

      <NumberField
        label="Required Count (how many concepts the student must hit for full credit)"
        value={value.requiredCount}
        onChange={(requiredCount) => onChange({ ...value, requiredCount })}
        min={1}
      />

      <div className="flex flex-col gap-3 border-t border-[#f3f4f6] pt-4">
        <span className="text-xs font-semibold text-[#4a5565]">
          Reasons (accepted "because / so / since" phrasings — optional)
        </span>
        {value.reasons.map((reason) => (
          <div
            key={reason.id}
            className="flex flex-col gap-2 rounded-xl border border-[#e5e7eb] p-3"
          >
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={reason.label}
                onChange={(event) => updateReason(reason.id, { label: event.target.value })}
                placeholder="Label (e.g. reduces coupling)"
                className="h-[35px] flex-1 rounded-lg border border-[#e5e7eb] px-3 text-sm text-[#111827] placeholder:text-[#111827]/40 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => removeReason(reason.id)}
                aria-label="Remove reason"
                className="flex size-6 shrink-0 items-center justify-center rounded text-[#99a1af] hover:bg-[#f3f4f6]"
              >
                <XIcon className="size-3.5" />
              </button>
            </div>
            <TagListEditor
              values={reason.terms}
              onChange={(terms) => updateReason(reason.id, { terms })}
              placeholder="Accepted word/phrase"
            />
          </div>
        ))}
        <button
          type="button"
          onClick={addReason}
          className="flex w-fit items-center gap-1.5 text-xs font-semibold text-[#c9940a] hover:underline"
        >
          <PlusIcon className="size-3" />
          Add reason
        </button>
      </div>

      <div className="flex flex-col gap-3 border-t border-[#f3f4f6] pt-4">
        <span className="text-xs font-semibold text-[#4a5565]">
          Misconceptions (common wrong ideas — optional)
        </span>
        {value.misconceptions.map((misconception) => (
          <div
            key={misconception.id}
            className="flex flex-col gap-2 rounded-xl border border-[#e5e7eb] p-3"
          >
            <div className="flex items-center gap-2">
              <span className="w-6 shrink-0 text-center text-xs font-semibold text-[#99a1af]">
                {misconception.id}
              </span>
              <div className="flex-1" />
              <NumberField
                label="Penalty"
                value={misconception.penalty}
                onChange={(penalty) => updateMisconception(misconception.id, { penalty })}
                min={0}
              />
              <button
                type="button"
                onClick={() => removeMisconception(misconception.id)}
                aria-label="Remove misconception"
                className="flex size-6 shrink-0 items-center justify-center rounded text-[#99a1af] hover:bg-[#f3f4f6]"
              >
                <XIcon className="size-3.5" />
              </button>
            </div>
            <TermMatchEditor
              value={misconception}
              onChange={(match) => updateMisconception(misconception.id, match)}
            />
          </div>
        ))}
        <button
          type="button"
          onClick={addMisconception}
          className="flex w-fit items-center gap-1.5 text-xs font-semibold text-[#c9940a] hover:underline"
        >
          <PlusIcon className="size-3" />
          Add misconception
        </button>
      </div>

      <div className="flex flex-col gap-1.5 border-t border-[#f3f4f6] pt-4">
        <span className="text-xs font-semibold text-[#4a5565]">
          Alias Map (phrase → canonical word, applied before matching)
        </span>
        <KeyValueListEditor
          value={value.aliasMap}
          onChange={(aliasMap) => onChange({ ...value, aliasMap })}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-semibold text-[#4a5565]">
          Neutral Words (harmless filler, ignored when grading)
        </span>
        <TagListEditor
          values={value.neutral}
          onChange={(neutral) => onChange({ ...value, neutral })}
          placeholder="e.g. data structure"
        />
      </div>
    </div>
  );
}
