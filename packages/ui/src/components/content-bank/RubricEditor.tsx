import type {
  ContentBankGradingLevel,
  ContentBankItemType,
  ContentBankRubricCriterion,
} from '@topsprep/types';

type RubricLevelKey = 'excellent' | 'satisfactory' | 'unsatisfactory' | 'poor' | 'incorrect';

const LEVEL_COLUMNS: { key: RubricLevelKey; label: string; percent: string; textClass: string }[] =
  [
    { key: 'excellent', label: 'Excellent', percent: '(100%)', textClass: 'text-[#c9940a]' },
    { key: 'satisfactory', label: 'Satisfactory', percent: '(85%)', textClass: 'text-[#f5b731]' },
    {
      key: 'unsatisfactory',
      label: 'Unsatisfactory',
      percent: '(70%)',
      textClass: 'text-[#f59e0b]',
    },
    { key: 'poor', label: 'Poor', percent: '(55%)', textClass: 'text-[#ef4444]' },
    { key: 'incorrect', label: 'Incorrect', percent: '(0%)', textClass: 'text-[#9ca3af]' },
  ];

const GRADING_LEVELS: { value: ContentBankGradingLevel; label: string }[] = [
  { value: 'lenient', label: 'Lenient' },
  { value: 'standard', label: 'Standard' },
  { value: 'strict', label: 'Strict' },
];

type RubricItemType = Exclude<ContentBankItemType, 'multiple-choice'>;

const RUBRIC_CRITERIA: Record<RubricItemType, ContentBankRubricCriterion[]> = {
  coding: [
    {
      id: 'coding-correctness',
      label: 'Functional correctness',
      points: 5,
      excellent: 'Meets all requirements and produces correct results.',
      satisfactory: 'Meets most requirements with minor defects.',
      unsatisfactory: 'Partially meets requirements with notable defects.',
      poor: 'Shows limited working behavior.',
      incorrect: 'Does not meet the requirements.',
    },
    {
      id: 'coding-quality',
      label: 'Code quality',
      points: 3,
      excellent: 'Clear, well-structured, and maintainable code.',
      satisfactory: 'Generally clear with minor organization issues.',
      unsatisfactory: 'Understandable but inconsistently structured.',
      poor: 'Difficult to follow or maintain.',
      incorrect: 'No meaningful or readable implementation.',
    },
    {
      id: 'coding-edge-cases',
      label: 'Edge cases',
      points: 2,
      excellent: 'Handles relevant boundary and invalid cases.',
      satisfactory: 'Handles most relevant edge cases.',
      unsatisfactory: 'Handles some edge cases but misses important ones.',
      poor: 'Rarely accounts for edge cases.',
      incorrect: 'Does not handle relevant edge cases.',
    },
  ],
  'short-answer': [
    {
      id: 'short-answer-accuracy',
      label: 'Accuracy',
      points: 5,
      excellent: 'All key statements are correct.',
      satisfactory: 'Mostly correct with a minor inaccuracy.',
      unsatisfactory: 'Partly correct with notable inaccuracies.',
      poor: 'Mostly inaccurate.',
      incorrect: 'The response is incorrect or missing.',
    },
    {
      id: 'short-answer-completeness',
      label: 'Completeness',
      points: 3,
      excellent: 'Addresses every required part of the prompt.',
      satisfactory: 'Addresses nearly all required parts.',
      unsatisfactory: 'Addresses some required parts.',
      poor: 'Addresses very little of the prompt.',
      incorrect: 'Does not address the prompt.',
    },
    {
      id: 'short-answer-clarity',
      label: 'Clarity',
      points: 2,
      excellent: 'Explanation is concise and easy to follow.',
      satisfactory: 'Generally clear with minor ambiguity.',
      unsatisfactory: 'Meaning is partly unclear.',
      poor: 'Difficult to understand.',
      incorrect: 'No clear explanation is provided.',
    },
  ],
  diagramming: [
    {
      id: 'diagramming-components',
      label: 'Components',
      points: 4,
      excellent: 'All required components are present and appropriate.',
      satisfactory: 'Most components are present with minor omissions.',
      unsatisfactory: 'Some components are present; important ones are missing.',
      poor: 'Few required components are represented.',
      incorrect: 'Required components are absent or incorrect.',
    },
    {
      id: 'diagramming-relationships',
      label: 'Relationships and flow',
      points: 4,
      excellent: 'Relationships and flow are represented correctly.',
      satisfactory: 'Mostly correct with a minor relationship error.',
      unsatisfactory: 'Several relationships or flow details are incorrect.',
      poor: 'Relationships are largely unclear or incorrect.',
      incorrect: 'No valid relationships or flow are shown.',
    },
    {
      id: 'diagramming-notation',
      label: 'Clarity and notation',
      points: 2,
      excellent: 'Clear layout and consistent notation.',
      satisfactory: 'Readable with minor notation issues.',
      unsatisfactory: 'Partly readable with inconsistent notation.',
      poor: 'Difficult to interpret.',
      incorrect: 'Cannot be interpreted.',
    },
  ],
};

export function getRubricCriteria(type: RubricItemType): ContentBankRubricCriterion[] {
  return RUBRIC_CRITERIA[type].map((criterion) => ({ ...criterion }));
}

export interface RubricEditorProps {
  readonly type: RubricItemType;
  readonly gradingLevel: ContentBankGradingLevel;
  readonly onGradingLevelChange: (level: ContentBankGradingLevel) => void;
}

/**
 * @description Self-assessment rubric builder shared by the Coding, Short Answer, and
 * Diagramming item editors (Multiple Choice is auto-scored and doesn't use this). Each row is a
 * criterion scored across five performance levels; the AI Gateway uses this rubric to grade
 * student responses at the chosen strictness. All state is controlled by the caller.
 * @param props - Current rubric state and change handlers.
 */
export function RubricEditor({
  type,
  gradingLevel,
  onGradingLevelChange,
}: RubricEditorProps): React.JSX.Element {
  const criteria = RUBRIC_CRITERIA[type];
  const maxPoints = criteria.reduce((sum, criterion) => sum + criterion.points, 0);
  const totalAllocated = criteria.reduce((sum, criterion) => sum + criterion.points, 0);

  return (
    <div className="w-full border-t border-[#f3f4f6] pt-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-heading text-sm font-semibold text-[#101828]">Rubric</p>
          <p className="pt-0.5 text-xs text-[#99a1af]">
            Type-specific criteria are fixed. Adjust leniency to change grading tolerance.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[#6a7282]">Leniency:</span>
            <div className="flex overflow-hidden rounded-lg border border-[#e5e7eb]">
              {GRADING_LEVELS.map((level) => {
                const active = level.value === gradingLevel;
                return (
                  <button
                    key={level.value}
                    type="button"
                    onClick={() => onGradingLevelChange(level.value)}
                    className={`px-2.5 py-1.5 text-xs font-medium ${
                      active ? 'bg-[#f5b731] text-[#101828]' : 'text-[#6a7282] hover:bg-[#f9fafb]'
                    }`}
                  >
                    {level.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[#6a7282]">Max pts</span>
            <span className="flex h-[29px] w-14 items-center justify-center rounded-lg border border-[#e5e7eb] text-sm text-[#111827]">
              {maxPoints}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto rounded-xl border border-[#e5e7eb]">
        <table className="w-full min-w-[900px] table-fixed border-collapse text-left">
          <thead>
            <tr className="border-b border-[#e5e7eb] bg-[#faf8f2]">
              <th className="w-[130px] px-4 py-3 text-xs font-semibold text-[#4a5565]">Rubric</th>
              <th className="w-[70px] px-2 py-3 text-center text-[11px] font-semibold text-[#99a1af]">
                Pts
              </th>
              {LEVEL_COLUMNS.map((column) => (
                <th key={column.key} className="border-l border-[#f3f4f6] px-4 py-3 align-top">
                  <p className={`text-xs font-bold ${column.textClass}`}>{column.label}</p>
                  <p className="text-[11px] font-semibold text-[#99a1af]">{column.percent}</p>
                </th>
              ))}
              <th className="w-8" />
            </tr>
          </thead>
          <tbody>
            {criteria.map((criterion) => (
              <tr key={criterion.id} className="border-b border-[#f3f4f6] last:border-b-0">
                <td className="px-4 py-3 align-top">
                  <p className="text-xs font-medium text-[#111827]">{criterion.label}</p>
                </td>
                <td className="px-2 py-3 text-center align-top text-xs text-[#111827]">
                  {criterion.points}
                </td>
                {LEVEL_COLUMNS.map((column) => (
                  <td key={column.key} className="border-l border-[#f3f4f6] px-4 py-3 align-top">
                    <p className={`pb-1.5 text-sm font-bold ${column.textClass}`}>—</p>
                    <p className="text-xs leading-5 text-[#374151]">{criterion[column.key]}</p>
                  </td>
                ))}
                <td className="px-2 py-3 align-top" />
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex items-center justify-end border-t border-[#f3f4f6] bg-[#faf8f2] px-4 py-3">
          <p className="text-xs text-[#99a1af]">
            Total allocated: <span className="font-bold text-[#364153]">{totalAllocated}</span>
            <span className="text-[#d1d5dc]"> / </span>
            <span className="font-bold text-[#364153]">{maxPoints} pts</span>
          </p>
        </div>
      </div>
    </div>
  );
}
