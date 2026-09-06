import type { ContentBankGradingLevel, ContentBankRubricCriterion } from '@topsprep/types';
import { PlusIcon } from '../icons/PlusIcon';
import { XIcon } from '../icons/XIcon';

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

function createBlankCriterion(): ContentBankRubricCriterion {
  return {
    id: crypto.randomUUID(),
    label: '',
    points: 0,
    excellent: '',
    satisfactory: '',
    unsatisfactory: '',
    poor: '',
    incorrect: '',
  };
}

export interface RubricEditorProps {
  gradingLevel: ContentBankGradingLevel;
  maxPoints: number;
  criteria: ContentBankRubricCriterion[];
  onGradingLevelChange: (level: ContentBankGradingLevel) => void;
  onMaxPointsChange: (points: number) => void;
  onCriteriaChange: (criteria: ContentBankRubricCriterion[]) => void;
}

/**
 * @description Self-assessment rubric builder shared by the Coding, Short Answer, and
 * Diagramming item editors (Multiple Choice is auto-scored and doesn't use this). Each row is a
 * criterion scored across five performance levels; the AI Gateway uses this rubric to grade
 * student responses at the chosen strictness. All state is controlled by the caller.
 * @param props - Current rubric state and change handlers.
 */
export function RubricEditor({
  gradingLevel,
  maxPoints,
  criteria,
  onGradingLevelChange,
  onMaxPointsChange,
  onCriteriaChange,
}: RubricEditorProps): React.JSX.Element {
  const totalAllocated = criteria.reduce((sum, criterion) => sum + criterion.points, 0);

  function updateCriterion(id: string, patch: Partial<ContentBankRubricCriterion>): void {
    onCriteriaChange(
      criteria.map((criterion) => (criterion.id === id ? { ...criterion, ...patch } : criterion)),
    );
  }

  function removeCriterion(id: string): void {
    onCriteriaChange(criteria.filter((criterion) => criterion.id !== id));
  }

  return (
    <div className="w-full border-t border-[#f3f4f6] pt-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-heading text-sm font-semibold text-[#101828]">Rubric</p>
          <p className="pt-0.5 text-xs text-[#99a1af]">
            Define criteria and performance levels. AI will use this rubric to grade student
            responses.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[#6a7282]">Grading level:</span>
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
            <input
              type="number"
              min={0}
              value={maxPoints}
              onChange={(event) => onMaxPointsChange(Number(event.target.value) || 0)}
              className="h-[29px] w-14 rounded-lg border border-[#e5e7eb] px-2 text-center text-sm text-[#111827] focus:outline-none"
            />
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
                  <input
                    type="text"
                    value={criterion.label}
                    onChange={(event) =>
                      updateCriterion(criterion.id, { label: event.target.value })
                    }
                    placeholder="e.g. Accuracy"
                    className="h-[29px] w-full rounded-lg border border-[#e5e7eb] px-2.5 text-xs text-[#111827] placeholder:text-[#d1d5dc] focus:outline-none"
                  />
                </td>
                <td className="px-2 py-3 align-top">
                  <input
                    type="number"
                    min={0}
                    value={criterion.points}
                    onChange={(event) =>
                      updateCriterion(criterion.id, { points: Number(event.target.value) || 0 })
                    }
                    className="h-[29px] w-14 rounded-lg border border-[#e5e7eb] px-2 text-center text-xs text-[#111827] focus:outline-none"
                  />
                </td>
                {LEVEL_COLUMNS.map((column) => (
                  <td key={column.key} className="border-l border-[#f3f4f6] px-4 py-3 align-top">
                    <p className={`pb-1.5 text-sm font-bold ${column.textClass}`}>—</p>
                    <textarea
                      value={criterion[column.key]}
                      onChange={(event) =>
                        updateCriterion(criterion.id, { [column.key]: event.target.value })
                      }
                      placeholder={`Describe ${column.label.toLowerCase()} performance…`}
                      rows={2}
                      className="w-full resize-none rounded-lg border border-[#f3f4f6] bg-[#f9fafb] px-2.5 py-1.5 text-xs text-[#374151] placeholder:text-[#d1d5dc] focus:outline-none"
                    />
                  </td>
                ))}
                <td className="px-2 py-3 align-top">
                  <button
                    type="button"
                    onClick={() => removeCriterion(criterion.id)}
                    aria-label="Remove criterion"
                    className="flex size-7 items-center justify-center rounded text-[#99a1af] hover:bg-[#f3f4f6] hover:text-[#991b1b]"
                  >
                    <XIcon className="size-3" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex items-center justify-between border-t border-[#f3f4f6] bg-[#faf8f2] px-4 py-3">
          <button
            type="button"
            onClick={() => onCriteriaChange([...criteria, createBlankCriterion()])}
            className="flex items-center gap-1.5 text-xs font-semibold text-[#c9940a] hover:underline"
          >
            <PlusIcon className="size-3" />
            Add Criterion
          </button>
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

export { createBlankCriterion };
