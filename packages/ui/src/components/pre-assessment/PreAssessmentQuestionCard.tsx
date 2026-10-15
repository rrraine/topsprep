export interface PreAssessmentQuestionOption {
  id: string;
  label: string;
}

export interface PreAssessmentQuestion {
  id: string;
  /** Badge label — a TOPCIT module name (e.g. "Software Development") or a granular syllabus
   *  topic name (e.g. "Redundant Storage"). Drives the badge color via a stable hash, not a fixed
   *  lookup, since real diagnostic items carry topic-level names the badge has no fixed palette
   *  entry for. */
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

/** Same four tones the original fixed category lookup used, now picked by hash instead of exact
 *  name match — a topic-level category (most real diagnostic items) still gets a real color
 *  instead of always falling through to a flat gray. */
const CATEGORY_COLOR_PALETTE = [
  'bg-[#fbe4ef] text-[#a3184f]',
  'bg-[#e3f5e6] text-[#1f7a3d]',
  'bg-[#e3f0fb] text-[#1f5f9e]',
  'bg-[#f5ead9] text-[#8a5a24]',
];

/** Deterministic (not cryptographic) string hash — same category always gets the same color, both
 *  within one render and across question navigation. */
function categoryColorClasses(category: string): string {
  let hash = 0;
  for (let index = 0; index < category.length; index++) {
    hash = (hash * 31 + category.charCodeAt(index)) | 0;
  }
  const paletteIndex = Math.abs(hash) % CATEGORY_COLOR_PALETTE.length;
  return CATEGORY_COLOR_PALETTE[paletteIndex]!;
}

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
  const categoryClasses = categoryColorClasses(question.category);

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

      <p className="whitespace-pre-line text-base leading-snug font-bold text-[#101828]">
        {question.prompt}
      </p>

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
