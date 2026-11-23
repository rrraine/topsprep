import {
  CODE_ANSWER_MAX_CHARS,
  DIAGRAM_ANSWER_MAX_CHARS,
  isDiagramKind,
  type CriticalThinkingContentData,
  type PracticalKindValue,
} from '@topsprep/types';

/** Fewest labelled shapes a model diagram needs — matches the server's check. */
export const MIN_MODEL_DIAGRAM_LABELLED_SHAPES = 2;

/** The "Practical task" part of the Add/Edit question form. */
export interface PracticalFieldsState {
  enabled: boolean;
  kind: PracticalKindValue;
  /** Model diagram, as draw.io XML (diagram kinds). */
  diagramXml: string;
  /** Model source code (the `CODE` kind). */
  code: string;
}

export const BLANK_PRACTICAL_STATE: PracticalFieldsState = {
  enabled: false,
  kind: 'CLASS',
  diagramXml: '',
  code: '',
};

/** The practical fields an item carries, as the API sends them. */
export interface PracticalItemFields {
  practicalKind?: PracticalKindValue;
  modelDiagramXml?: string;
  criticalThinking?: CriticalThinkingContentData;
}

/** What the create/update request needs for a practical task. */
export interface PracticalPayload {
  practicalKind: PracticalKindValue;
  modelDiagramXml?: string;
  criticalThinking?: CriticalThinkingContentData;
}

function hasVisibleText(label: string): boolean {
  const text = label
    .replace(/&lt;[^&]*?&gt;/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ');
  return text.trim().length > 0;
}

/**
 * @description How many shapes (not connectors) in a draw.io XML string carry a visible label.
 * A light text scan, not a full parse — the server does the authoritative check.
 */
export function countLabelledShapes(xml: string): number {
  let count = 0;
  for (const match of xml.matchAll(/<mxCell\b[^>]*>/g)) {
    const tag = match[0];
    if (!/\bvertex="1"/.test(tag)) continue;
    const value = /\bvalue="([^"]*)"/.exec(tag)?.[1] ?? '';
    if (hasVisibleText(value)) count += 1;
  }
  return count;
}

/** @description A message saying what is missing from the practical fields, or `null` when fine. */
export function validatePracticalFields(state: PracticalFieldsState): string | null {
  if (!state.enabled) return null;
  if (!isDiagramKind(state.kind)) {
    if (!state.code.trim()) return 'Add the model code.';
    if (state.code.length > CODE_ANSWER_MAX_CHARS) {
      return `The model code is over the ${CODE_ANSWER_MAX_CHARS.toLocaleString('en-US')} character limit.`;
    }
    return null;
  }
  if (state.diagramXml.length > DIAGRAM_ANSWER_MAX_CHARS) {
    return 'The model diagram is too large.';
  }
  if (countLabelledShapes(state.diagramXml) < MIN_MODEL_DIAGRAM_LABELLED_SHAPES) {
    return `Draw the model diagram with at least ${MIN_MODEL_DIAGRAM_LABELLED_SHAPES} labelled shapes.`;
  }
  return null;
}

/** @description The request fields for a practical task, or `null` when the toggle is off. */
export function buildPracticalPayload(state: PracticalFieldsState): PracticalPayload | null {
  if (!state.enabled) return null;
  if (isDiagramKind(state.kind)) {
    return { practicalKind: state.kind, modelDiagramXml: state.diagramXml };
  }
  return { practicalKind: state.kind, criticalThinking: { modelAnswerText: state.code } };
}

/** @description Restores the practical fields from an existing item (for the edit form). */
export function practicalStateFromItem(item: PracticalItemFields): PracticalFieldsState {
  if (!item.practicalKind) return BLANK_PRACTICAL_STATE;
  return {
    enabled: true,
    kind: item.practicalKind,
    diagramXml: item.modelDiagramXml ?? '',
    code: isDiagramKind(item.practicalKind) ? '' : (item.criticalThinking?.modelAnswerText ?? ''),
  };
}
