'use client';

import {
  isRubricValid,
  rubricWeightSum,
  slugifyRubricCriterionId,
  type RubricQualityLevel,
  type StaticRubricCriterion,
} from '@topsprep/types';
import { LockIcon } from '../icons/LockIcon';
import { PencilIcon } from '../icons/PencilIcon';
import { PlusIcon } from '../icons/PlusIcon';
import { XIcon } from '../icons/XIcon';
import { PbButton } from '../pebble/PbButton';

const LEVEL_COLUMNS: { key: RubricQualityLevel; label: string }[] = [
  { key: 'excellent', label: 'Excellent' },
  { key: 'satisfactory', label: 'Satisfactory' },
  { key: 'unsatisfactory', label: 'Unsatisfactory' },
  { key: 'poor', label: 'Poor' },
  { key: 'incorrect', label: 'Incorrect' },
];

function blankCriterion(existingIds: readonly string[]): StaticRubricCriterion {
  return {
    id: slugifyRubricCriterionId('', existingIds),
    label: '',
    weightPercent: 0,
    levels: {
      excellent: '',
      satisfactory: '',
      unsatisfactory: '',
      poor: '',
      incorrect: '',
    },
  };
}

export interface RubricPanelProps {
  rubric: StaticRubricCriterion[];
  locked: boolean;
  onLockedChange: (locked: boolean) => void;
  onRubricChange: (rubric: StaticRubricCriterion[]) => void;
  /** `false` hides the Edit/Lock control entirely and always renders read-only, regardless of
   *  `locked` — for a caller with no edit capability at all (e.g. a Rejected-tab preview).
   *  Defaults to `true`. */
  editable?: boolean;
  /** Disables Edit/Lock and shows a spinner on Lock while an async save triggered by locking is in
   *  flight. Defaults to `false`. */
  saving?: boolean;
}

/**
 * @description The AI-grading rubric for a Description/non-practical Critical Thinking item —
 * criteria and their weights (not the fixed 5-level scoring scale, which is global). Locked by
 * default, showing the live default or the question's own stored custom rubric read-only; an
 * Edit button unlocks row-level editing (add/remove criteria, edit label/weight/level text), and
 * Lock only succeeds once every criterion is complete and weights sum to exactly 100
 * (`isRubricValid`) — there's no snapshot/revert, matching the rest of this form's pattern of
 * disabling the gated action rather than offering to cancel out of an edit.
 */
export function RubricPanel({
  rubric,
  locked,
  onLockedChange,
  onRubricChange,
  editable = true,
  saving = false,
}: RubricPanelProps): React.JSX.Element {
  const effectiveLocked = !editable || locked;
  const weightSum = rubricWeightSum(rubric);
  const valid = isRubricValid(rubric);

  function updateCriterion(index: number, patch: Partial<StaticRubricCriterion>): void {
    onRubricChange(
      rubric.map((criterion, i) => (i === index ? { ...criterion, ...patch } : criterion)),
    );
  }

  function updateLevel(index: number, level: RubricQualityLevel, text: string): void {
    const criterion = rubric[index]!;
    updateCriterion(index, { levels: { ...criterion.levels, [level]: text } });
  }

  function removeCriterion(index: number): void {
    onRubricChange(rubric.filter((_, i) => i !== index));
  }

  function addCriterion(): void {
    onRubricChange([...rubric, blankCriterion(rubric.map((criterion) => criterion.id))]);
  }

  return (
    <div className="border-t border-pb-divider pt-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[15px] font-bold text-pb-ink">Rubric</p>
          <p className="pt-0.5 text-xs text-pb-muted">
            AI grades against these criteria. The default rubric is used as-is unless you customize
            it — the 5-level scoring scale itself is fixed.
          </p>
        </div>
        {editable ? (
          locked ? (
            <PbButton
              variant="secondary"
              size="sm"
              iconLeft={<PencilIcon className="size-3.5" />}
              disabled={saving}
              onClick={() => onLockedChange(false)}
            >
              Edit
            </PbButton>
          ) : (
            <PbButton
              variant="secondary"
              size="sm"
              iconLeft={<LockIcon className="size-3.5" />}
              disabled={!valid || saving}
              busy={saving}
              title={
                valid
                  ? undefined
                  : 'Every criterion needs a label, a weight, and all five level descriptions, and weights must total 100%.'
              }
              onClick={() => onLockedChange(true)}
            >
              Lock
            </PbButton>
          )
        ) : null}
      </div>

      <div className="mt-4 overflow-x-auto rounded-xl border border-pb-border">
        <table className="w-full min-w-[900px] table-fixed border-collapse text-left">
          <thead>
            <tr className="border-b border-pb-border bg-pb-surface-2">
              <th className="w-[160px] px-4 py-3 text-xs font-semibold text-pb-ink">Criterion</th>
              <th className="w-[70px] px-2 py-3 text-center text-[11px] font-semibold text-pb-muted">
                Weight %
              </th>
              {LEVEL_COLUMNS.map((column) => (
                <th
                  key={column.key}
                  className="border-l border-pb-divider px-4 py-3 text-xs font-bold text-pb-ink"
                >
                  {column.label}
                </th>
              ))}
              {effectiveLocked ? null : <th className="w-8" />}
            </tr>
          </thead>
          <tbody>
            {rubric.map((criterion, index) => {
              const incomplete = effectiveLocked
                ? false
                : criterion.label.trim().length === 0 ||
                  criterion.weightPercent <= 0 ||
                  LEVEL_COLUMNS.some((column) => !criterion.levels[column.key]?.trim());
              return (
                <tr key={criterion.id} className="border-b border-pb-divider last:border-b-0">
                  <td
                    className={`px-4 py-3 align-top ${incomplete ? 'border-l-2 border-l-pb-red-600' : ''}`}
                  >
                    {effectiveLocked ? (
                      <p className="text-xs font-semibold text-pb-ink">{criterion.label}</p>
                    ) : (
                      <input
                        type="text"
                        value={criterion.label}
                        onChange={(event) => updateCriterion(index, { label: event.target.value })}
                        placeholder="e.g. Conceptual Accuracy"
                        className="h-[29px] w-full rounded-lg border border-pb-border bg-pb-surface px-2.5 text-xs text-pb-ink placeholder:text-pb-faint focus:outline-none"
                      />
                    )}
                  </td>
                  <td className="px-2 py-3 align-top">
                    {effectiveLocked ? (
                      <p className="text-center text-xs text-pb-ink">{criterion.weightPercent}</p>
                    ) : (
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={criterion.weightPercent}
                        onChange={(event) =>
                          updateCriterion(index, { weightPercent: Number(event.target.value) || 0 })
                        }
                        className="h-[29px] w-14 rounded-lg border border-pb-border bg-pb-surface px-2 text-center text-xs text-pb-ink focus:outline-none"
                      />
                    )}
                  </td>
                  {LEVEL_COLUMNS.map((column) => (
                    <td key={column.key} className="border-l border-pb-divider px-4 py-3 align-top">
                      {effectiveLocked ? (
                        <p className="text-xs text-pb-muted">{criterion.levels[column.key]}</p>
                      ) : (
                        <textarea
                          value={criterion.levels[column.key]}
                          onChange={(event) => updateLevel(index, column.key, event.target.value)}
                          placeholder={`Describe ${column.label.toLowerCase()} performance…`}
                          rows={2}
                          className="w-full resize-none rounded-lg border border-pb-divider bg-pb-surface-2 px-2.5 py-1.5 text-xs text-pb-ink placeholder:text-pb-faint focus:outline-none"
                        />
                      )}
                    </td>
                  ))}
                  {effectiveLocked ? null : (
                    <td className="px-2 py-3 align-top">
                      <button
                        type="button"
                        onClick={() => removeCriterion(index)}
                        aria-label="Remove criterion"
                        className="flex size-6 shrink-0 items-center justify-center rounded text-pb-muted hover:bg-pb-surface-3"
                      >
                        <XIcon className="size-3.5" />
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>

        {effectiveLocked ? null : (
          <div className="flex items-center justify-between border-t border-pb-divider bg-pb-surface-2 px-4 py-3">
            <button
              type="button"
              onClick={addCriterion}
              className="flex items-center gap-1.5 text-xs font-semibold text-pb-ink hover:underline"
            >
              <PlusIcon className="size-3" />
              Add Criterion
            </button>
            <p
              className={`text-xs font-semibold ${weightSum === 100 ? 'text-pb-muted' : 'text-pb-red-600'}`}
            >
              {weightSum}% / 100%
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
