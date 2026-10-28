import type {
  IdentificationContentData,
  ShortAnswerModelAnswer,
  WrittenContentData,
} from '@topsprep/types';
import { PlusIcon } from '../icons/PlusIcon';
import { XIcon } from '../icons/XIcon';

const MAX_ALIASES = 7;
const MIN_MODEL_ANSWERS = 1;

export function createBlankIdentification(): IdentificationContentData {
  return { subtype: 'IDENTIFICATION', requiredCount: 1, answers: [createBlankModelAnswer(1)] };
}

/** Written has nothing to author beyond the subtype — graded like Description, against the
 *  item's shared Explanation field (see `WrittenContentData`'s doc comment). */
export function createBlankWritten(): WrittenContentData {
  return { subtype: 'WRITTEN' };
}

function createBlankModelAnswer(id: number): ShortAnswerModelAnswer {
  return { id, text: '', aliases: [] };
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
      <span className="text-xs font-semibold text-pb-ink">{label}</span>
      <input
        type="number"
        min={min}
        value={value}
        onChange={(event) => onChange(Number(event.target.value) || min)}
        className="h-9 w-14 rounded-full border border-pb-border bg-pb-surface px-2 text-center text-sm text-pb-ink outline-none transition-[border-color] duration-200 focus:border-pb-ink"
      />
    </label>
  );
}

/** Add/remove list of plain strings — used for a model answer's aliases. `max` disables "Add"
 *  once reached (aliases cap at 7). */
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
            className="h-9 flex-1 rounded-full border border-pb-border bg-pb-surface px-4 text-xs text-pb-ink placeholder:text-pb-faint outline-none transition-[border-color] duration-200 focus:border-pb-ink"
          />
          <button
            type="button"
            onClick={() => onChange(values.filter((_, i) => i !== index))}
            aria-label="Remove"
            className="pb-hit flex size-8 shrink-0 items-center justify-center rounded-full text-pb-muted transition-colors duration-200 hover:bg-pb-surface-3"
          >
            <XIcon className="size-3" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...values, ''])}
        disabled={max !== undefined && values.length >= max}
        className="flex w-fit items-center gap-1.5 text-xs font-semibold text-pb-green-700 hover:underline disabled:cursor-not-allowed disabled:opacity-40 disabled:no-underline"
      >
        <PlusIcon className="size-3" />
        Add
      </button>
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
        <span className="text-xs font-semibold text-pb-ink">Model Answers</span>
        {value.answers.map((answer) => (
          <div key={answer.id} className="rounded-xl border border-pb-border-strong p-3">
            <div className="flex items-center gap-2">
              <span className="w-5 shrink-0 text-center text-xs font-semibold text-pb-ink">
                {answer.id}
              </span>
              <input
                type="text"
                value={answer.text}
                onChange={(event) => updateAnswer(answer.id, { text: event.target.value })}
                placeholder="Model answer (e.g. encapsulation)"
                className="h-10 flex-1 rounded-full border border-pb-border bg-pb-surface px-4 text-sm text-pb-ink placeholder:text-pb-faint outline-none transition-[border-color] duration-200 focus:border-pb-ink"
              />
              <button
                type="button"
                onClick={() => removeAnswer(answer.id)}
                disabled={value.answers.length <= MIN_MODEL_ANSWERS}
                aria-label="Remove model answer"
                className="pb-hit flex size-8 shrink-0 items-center justify-center rounded-full text-pb-muted transition-colors duration-200 hover:bg-pb-surface-3 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <XIcon className="size-3.5" />
              </button>
            </div>
            <div className="mt-2 pl-7">
              <span className="text-[10px] font-semibold tracking-wider text-pb-muted uppercase">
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
          className="flex w-fit items-center gap-1.5 text-xs font-semibold text-pb-green-700 hover:underline"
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
