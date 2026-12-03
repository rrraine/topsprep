import type { PracticalKindValue } from '../constants/practical.constant.js';

/** A request to produce a diagram: an action verb followed, within the same sentence, by a diagram
 *  word. "Explain the diagram in the [Context]" or "refer to the class diagram" do not match. */
const DRAW_REQUEST =
  /\b(draw|sketch|design(?!\s+(principle|pattern|decision))|create|construct|illustrate|depict|produce|develop|prepare|complete|build)\b[^.?!]{0,80}\b(diagram|uml|erd|flow ?chart|use case|swim ?lane)/i;

/** Wording that makes a sub-question ask for words as well as (or instead of) a drawing: "draw
 *  (describe) …", "… in words", "… and discuss …". A sub-question should ask for one thing, so
 *  these are never treated as a drawn part automatically — they need splitting or stay written. */
const WRITTEN_WORDING =
  /\(describe\)|\bin words\b|\b(describe|discuss|explain|justify|compare|evaluate|state why|give (a|the) reason|identify)\b/i;

const KIND_PATTERNS: ReadonlyArray<readonly [PracticalKindValue, RegExp]> = [
  ['USE_CASE', /\buse[- ]case/i],
  ['SEQUENCE', /\bsequence\b/i],
  ['STATE', /\bstate[- ]?(machine|chart|diagram|transition)|\bstatechart/i],
  ['ACTIVITY', /\b(activity|swim ?lane)/i],
  ['ERD', /\b(erd|entity[- ]relationship)/i],
  ['FLOWCHART', /\bflow ?chart/i],
  ['CLASS', /\bclass\b/i],
];

/** The practical kind a statement's wording points to (`OTHER_DIAGRAM` when it names none). */
export function guessDiagramKind(statement: string): PracticalKindValue {
  for (const [kind, pattern] of KIND_PATTERNS) if (pattern.test(statement)) return kind;
  return 'OTHER_DIAGRAM';
}

export interface DrawnStatementVerdict {
  /** The diagram kind to draw, only when the statement asks for a drawing and nothing in words. */
  kind: PracticalKindValue | null;
  /** It asks for a drawing AND for words — an admin should split it into two sub-questions. */
  mixed: boolean;
}

/**
 * @description Decides from a sub-question's own wording whether the student should draw a
 * diagram. `kind` is set for a plain drawing request; a request that also asks for a description
 * or explanation is `mixed` and gets no kind (it stays a written part).
 */
export function classifyDrawnStatement(statement: string): DrawnStatementVerdict {
  const text = statement.replace(/\s+/g, ' ').trim();
  if (!DRAW_REQUEST.test(text)) return { kind: null, mixed: false };
  if (WRITTEN_WORDING.test(text)) return { kind: null, mixed: true };
  return { kind: guessDiagramKind(text), mixed: false };
}
