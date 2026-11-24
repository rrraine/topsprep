'use client';

import {
  CODE_ANSWER_MAX_CHARS,
  isDiagramKind,
  PRACTICAL_KIND_LABELS,
  PRACTICAL_KINDS,
  type PracticalKindValue,
} from '@topsprep/types';
import { useState } from 'react';
import { DrawioCanvas } from '../diagram/DrawioCanvas';
import { FieldSelect } from '../FieldSelect';
import { validatePracticalFields, type PracticalFieldsState } from './practical-fields';

const PRACTICAL_KIND_OPTIONS = PRACTICAL_KINDS.map((kind) => ({
  value: kind,
  label: PRACTICAL_KIND_LABELS[kind],
}));

const MODEL_DIAGRAM_HEIGHT = 420;

export interface PracticalTaskFieldsProps {
  value: PracticalFieldsState;
  onChange: (value: PracticalFieldsState) => void;
  /** Changes whenever the form is (re)loaded with a different item, so the editor restarts —
   *  the canvas only reads its starting diagram once. */
  canvasKey: string;
  /** `true` while the diagram's last edit is still inside the canvas's debounce window, so the
   *  form can hold Save until the up-to-date XML has reached its state. */
  onDiagramPendingChange?: (pending: boolean) => void;
}

/**
 * @description The "Practical task" section of the Add/Edit question form (critical-thinking
 * only): a toggle, the task kind, and the model answer — a draw.io canvas for the diagram kinds, a
 * monospace box for code. Practical items go through the same review as any other question.
 * @param props - The section's state, its change handler and the canvas restart key.
 */
export function PracticalTaskFields({
  value,
  onChange,
  canvasKey,
  onDiagramPendingChange,
}: PracticalTaskFieldsProps): React.JSX.Element {
  // The "what's missing" message waits for the first edit, so ticking the box doesn't open on an
  // error; an item that already has a model shows it straight away.
  const [edited, setEdited] = useState(false);
  const hasContent = value.diagramXml !== '' || value.code !== '';
  const problem = value.enabled && (edited || hasContent) ? validatePracticalFields(value) : null;
  const diagram = isDiagramKind(value.kind);

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-pb-border bg-pb-surface-2 p-4">
      <label className="flex items-center gap-2 text-xs font-semibold text-pb-ink">
        <input
          type="checkbox"
          checked={value.enabled}
          onChange={(event) => onChange({ ...value, enabled: event.target.checked })}
          className="size-4 accent-[#f5b731]"
        />
        Practical task — students answer by drawing a diagram or writing code
      </label>
      {value.enabled ? (
        <>
          <FieldSelect<PracticalKindValue>
            label="Task kind"
            value={value.kind}
            options={PRACTICAL_KIND_OPTIONS}
            onChange={(kind) => onChange({ ...value, kind })}
          />
          {diagram ? (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-pb-ink">
                Model diagram (draw at least 2 labelled shapes)
              </span>
              <DrawioCanvas
                key={`${canvasKey}-${value.kind}`}
                value={value.diagramXml}
                kind={value.kind}
                onChange={(diagramXml) => {
                  setEdited(true);
                  onChange({ ...value, diagramXml });
                }}
                onPendingChange={onDiagramPendingChange}
                height={MODEL_DIAGRAM_HEIGHT}
              />
            </div>
          ) : (
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-pb-ink">Model code</span>
              <textarea
                value={value.code}
                onChange={(event) => {
                  setEdited(true);
                  onChange({ ...value, code: event.target.value });
                }}
                rows={10}
                spellCheck={false}
                className="w-full resize-y rounded-2xl border border-pb-border bg-pb-surface px-4 py-3 font-mono text-xs text-pb-ink outline-none transition-[border-color] duration-200 focus:border-pb-ink"
              />
              <span
                className={`text-right text-[10px] ${
                  value.code.length > CODE_ANSWER_MAX_CHARS ? 'text-pb-red-600' : 'text-pb-muted'
                }`}
              >
                {value.code.length.toLocaleString('en-US')} /{' '}
                {CODE_ANSWER_MAX_CHARS.toLocaleString('en-US')} characters
              </span>
            </label>
          )}
          {problem ? <p className="text-xs text-pb-red-600">{problem}</p> : null}
        </>
      ) : null}
    </div>
  );
}
