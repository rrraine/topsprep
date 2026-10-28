import type { ContentBankGradingLevel, ContentBankRubricCriterion } from '@topsprep/types';
import { PlusIcon } from '../icons/PlusIcon';
import { XIcon } from '../icons/XIcon';

type RubricLevelKey = 'excellent' | 'satisfactory' | 'unsatisfactory' | 'poor' | 'incorrect';

const LEVEL_COLUMNS: { key: RubricLevelKey; label: string; percent: string; textClass: string }[] =
  [
    { key: 'excellent', label: 'Excellent', percent: '(100%)', textClass: 'text-pb-green-700' },
    {
      key: 'satisfactory',
      label: 'Satisfactory',
      percent: '(85%)',
      textClass: 'text-pb-green-700',
    },
    {
      key: 'unsatisfactory',
      label: 'Unsatisfactory',
      percent: '(70%)',
      textClass: 'text-pb-ink',
    },
    { key: 'poor', label: 'Poor', percent: '(55%)', textClass: 'text-pb-red-600' },
    { key: 'incorrect', label: 'Incorrect', percent: '(0%)', textClass: 'text-pb-muted' },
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
    <div className="w-full border-t border-pb-divider pt-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-pb-ink">Rubric</p>
          <p className="pt-0.5 text-xs text-pb-muted">
            Define criteria and performance levels. AI will use this rubric to grade student
            responses.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-pb-ink">Grading level:</span>
            <div className="flex overflow-hidden rounded-full border border-pb-border-strong">
              {GRADING_LEVELS.map((level) => {
                const active = level.value === gradingLevel;
                return (
                  <button
                    key={level.value}
                    type="button"
                    onClick={() => onGradingLevelChange(level.value)}
                    className={`px-2.5 py-1.5 text-xs font-medium ${
                      active ? 'bg-pb-green-500 text-pb-ink' : 'text-pb-muted hover:bg-pb-surface-2'
                    }`}
                  >
                    {level.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-pb-ink">Max pts</span>
            <input
              type="number"
              min={0}
              value={maxPoints}
              onChange={(event) => onMaxPointsChange(Number(event.target.value) || 0)}
              className="h-9 w-14 rounded-full border border-pb-border bg-pb-surface px-2 text-center text-sm text-pb-ink outline-none transition-[border-color] duration-200 focus:border-pb-ink"
            />
          </div>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto rounded-xl border border-pb-border-strong">
        <table className="w-full min-w-[900px] table-fixed border-collapse text-left">
          <thead>
            <tr className="border-b border-pb-border-strong bg-pb-surface-3">
              <th className="w-[130px] px-4 py-3 text-xs font-semibold text-pb-ink">Rubric</th>
              <th className="w-[70px] px-2 py-3 text-center text-[11px] font-semibold text-pb-muted">
                Pts
              </th>
              {LEVEL_COLUMNS.map((column) => (
                <th key={column.key} className="border-l border-pb-border px-4 py-3 align-top">
                  <p className={`text-xs font-bold ${column.textClass}`}>{column.label}</p>
                  <p className="text-[11px] font-semibold text-pb-muted">{column.percent}</p>
                </th>
              ))}
              <th className="w-8" />
            </tr>
          </thead>
          <tbody>
            {criteria.map((criterion) => (
              <tr key={criterion.id} className="border-b border-pb-border last:border-b-0">
                <td className="px-4 py-3 align-top">
                  <input
                    type="text"
                    value={criterion.label}
                    onChange={(event) =>
                      updateCriterion(criterion.id, { label: event.target.value })
                    }
                    placeholder="e.g. Accuracy"
                    className="h-9 w-full rounded-full border border-pb-border bg-pb-surface px-4 text-xs text-pb-ink placeholder:text-pb-faint outline-none transition-[border-color] duration-200 focus:border-pb-ink"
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
                    className="h-9 w-14 rounded-full border border-pb-border bg-pb-surface px-2 text-center text-xs text-pb-ink outline-none transition-[border-color] duration-200 focus:border-pb-ink"
                  />
                </td>
                {LEVEL_COLUMNS.map((column) => (
                  <td key={column.key} className="border-l border-pb-border px-4 py-3 align-top">
                    <p className={`pb-1.5 text-sm font-bold ${column.textClass}`}>—</p>
                    <textarea
                      value={criterion[column.key]}
                      onChange={(event) =>
                        updateCriterion(criterion.id, { [column.key]: event.target.value })
                      }
                      placeholder={`Describe ${column.label.toLowerCase()} performance…`}
                      rows={2}
                      className="w-full resize-none rounded-2xl border border-pb-border bg-pb-surface px-2.5 py-1.5 text-xs text-pb-ink placeholder:text-pb-faint outline-none transition-[border-color] duration-200 focus:border-pb-ink"
                    />
                  </td>
                ))}
                <td className="px-2 py-3 align-top">
                  <button
                    type="button"
                    onClick={() => removeCriterion(criterion.id)}
                    aria-label="Remove criterion"
                    className="pb-hit flex size-8 items-center justify-center rounded-full text-pb-muted transition-colors duration-200 hover:bg-pb-surface-3 hover:text-pb-red-700"
                  >
                    <XIcon className="size-3" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex items-center justify-between border-t border-pb-border bg-pb-surface-3 px-4 py-3">
          <button
            type="button"
            onClick={() => onCriteriaChange([...criteria, createBlankCriterion()])}
            className="flex items-center gap-1.5 text-xs font-semibold text-pb-green-700 hover:underline"
          >
            <PlusIcon className="size-3" />
            Add Criterion
          </button>
          <p className="text-xs text-pb-muted">
            Total allocated: <span className="font-bold text-pb-ink">{totalAllocated}</span>
            <span className="text-pb-faint"> / </span>
            <span className="font-bold text-pb-ink">{maxPoints} pts</span>
          </p>
        </div>
      </div>
    </div>
  );
}

export { createBlankCriterion };
