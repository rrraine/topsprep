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

// Same M1–M4 domain accent tokens StudyPlanCards uses (`MODULE_DOMAIN_VAR`), keyed by the
// TOPCIT module name shown on this card's badge instead of the module code.
const CATEGORY_DOMAIN_VAR: Record<string, string> = {
  'Software Development': 'var(--pb-domain-sw)',
  'Data Management': 'var(--pb-domain-data)',
  'Systems Architecture & Information Security': 'var(--pb-domain-sec)',
  'IT Business': 'var(--pb-domain-biz)',
};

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
  const domainColor = CATEGORY_DOMAIN_VAR[question.category];

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-pb-border bg-pb-surface p-5">
      <div className="flex items-center gap-2">
        <span
          className="rounded-full px-2.5 py-1 text-[11px] font-semibold text-pb-ink"
          style={
            domainColor
              ? { backgroundColor: domainColor, opacity: 0.9 }
              : { backgroundColor: 'var(--pb-surface-3)', color: 'var(--pb-muted)' }
          }
        >
          {question.category}
        </span>
        <span className="text-xs text-pb-faint">
          {questionNumber}/{totalQuestions}
        </span>
      </div>

      <p className="text-base leading-snug font-bold text-pb-ink">{question.prompt}</p>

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
                  ? 'border-pb-green-300 bg-pb-green-50 text-pb-ink'
                  : 'border-pb-border bg-pb-surface text-pb-ink hover:border-pb-border-strong'
              }`}
            >
              <span
                className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors duration-150 ${
                  selected ? 'bg-pb-green-700 text-pb-surface' : 'bg-pb-surface-3 text-pb-muted'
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
