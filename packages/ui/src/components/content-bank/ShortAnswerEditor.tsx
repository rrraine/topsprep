import type { ShortAnswerContentData } from '@topsprep/types';
import { PlusIcon } from '../icons/PlusIcon';
import { XIcon } from '../icons/XIcon';

const MIN_ANSWERS = 1;

export function createBlankShortAnswer(): ShortAnswerContentData {
  return { answers: [''] };
}

/** At least one non-empty accepted answer. */
export function isShortAnswerContentValid(data: ShortAnswerContentData): boolean {
  return data.answers.some((answer) => answer.trim().length > 0);
}

export interface ShortAnswerAnswersEditorProps {
  value: ShortAnswerContentData;
  onChange: (value: ShortAnswerContentData) => void;
}

/**
 * @description Identification-style authoring form: a plain list of accepted answers, one per
 * blank already named in the question text (e.g. "Choose the right term for Ⓐ, Ⓑ, Ⓒ") — matched
 * positionally and exactly against the student's entries, no fuzzy/alias matching.
 */
export function ShortAnswerAnswersEditor({
  value,
  onChange,
}: ShortAnswerAnswersEditorProps): React.JSX.Element {
  function updateAnswer(index: number, text: string): void {
    onChange({ answers: value.answers.map((answer, i) => (i === index ? text : answer)) });
  }

  function addAnswer(): void {
    onChange({ answers: [...value.answers, ''] });
  }

  function removeAnswer(index: number): void {
    onChange({ answers: value.answers.filter((_, i) => i !== index) });
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-[#4a5565]">Accepted Answers</span>
        <span className="text-[10px] text-[#99a1af]">
          One per blank named in the question, in order
        </span>
      </div>
      <div className="flex flex-col gap-1.5">
        {value.answers.map((answer, index) => (
          <div key={index} className="flex items-center gap-1.5">
            <span className="w-5 shrink-0 text-center text-xs font-semibold text-[#99a1af]">
              {index + 1}
            </span>
            <input
              type="text"
              value={answer}
              onChange={(event) => updateAnswer(index, event.target.value)}
              placeholder="e.g. TCP"
              className="h-[35px] flex-1 rounded-lg border border-[#e5e7eb] px-3 text-sm text-[#111827] placeholder:text-[#111827]/40 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => removeAnswer(index)}
              disabled={value.answers.length <= MIN_ANSWERS}
              aria-label="Remove answer"
              className="flex size-6 shrink-0 items-center justify-center rounded text-[#99a1af] hover:bg-[#f3f4f6] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <XIcon className="size-3.5" />
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={addAnswer}
        className="flex w-fit items-center gap-1.5 text-xs font-semibold text-[#c9940a] hover:underline"
      >
        <PlusIcon className="size-3" />
        Add answer
      </button>
    </div>
  );
}
