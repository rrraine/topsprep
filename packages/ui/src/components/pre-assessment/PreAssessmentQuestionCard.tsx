export interface PreAssessmentQuestionOption {
  id: string;
  label: string;
}

export interface PreAssessmentQuestion {
  id: string;
  /** TOPCIT module this item belongs to, e.g. "Software Development". Drives the badge color. */
  category: string;
  prompt: string;
  options: PreAssessmentQuestionOption[];
}

export interface PreAssessmentQuestionCardProps {
  question: PreAssessmentQuestion;
  /** 1-indexed position of this question in the overall quiz, shown next to the category badge. */
  questionNumber: number;
  totalQuestions: number;
  selectedOptionId: string | null;
  onSelectOption: (optionId: string) => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

const CATEGORY_COLOR_CLASSES: Record<string, string> = {
  'Software Development': 'bg-[#fbe4ef] text-[#a3184f]',
  'Data Management': 'bg-[#e3f5e6] text-[#1f7a3d]',
  'Systems Architecture & Information Security': 'bg-[#e3f0fb] text-[#1f5f9e]',
  'IT Business': 'bg-[#f5ead9] text-[#8a5a24]',
};

const DEFAULT_CATEGORY_COLOR = 'bg-[#f3f4f6] text-[#6a7282]';

/**
 * @description Single quiz question card: a colored category badge (with the question's overall
 * position out of the total), the question prompt, and a lettered, single-select list of answer
 * options. Purely presentational and controlled — selection state lives in the parent quiz.
 * @param props - The question data, its position, and selection state/handler.
 */
export function PreAssessmentQuestionCard({
  question,
  questionNumber,
  totalQuestions,
  selectedOptionId,
  onSelectOption,
}: PreAssessmentQuestionCardProps): React.JSX.Element {
  const categoryClasses = CATEGORY_COLOR_CLASSES[question.category] ?? DEFAULT_CATEGORY_COLOR;

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-[#f3f4f6] bg-white p-5 shadow-sm">
      <div className="flex items-center gap-2">
        <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${categoryClasses}`}>
          {question.category}
        </span>
        <span className="text-xs text-[#99a1af]">
          {questionNumber}/{totalQuestions}
        </span>
      </div>

      <p className="text-base leading-snug font-bold text-[#101828]">{question.prompt}</p>

      <div className="flex flex-col gap-2.5">
        {question.options.map((option, index) => {
          const selected = selectedOptionId === option.id;
          const letter = OPTION_LETTERS[index] ?? String(index + 1);
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => onSelectOption(option.id)}
              className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left text-sm transition-colors duration-150 ${
                selected
                  ? 'border-gold/50 bg-gold/15 text-[#101828]'
                  : 'border-[#f3f4f6] bg-white text-[#364153] hover:border-[#e5e7eb]'
              }`}
            >
              <span
                className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors duration-150 ${
                  selected ? 'bg-gold text-white' : 'bg-[#f3f4f6] text-[#6a7282]'
                }`}
              >
                {letter}
              </span>
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
