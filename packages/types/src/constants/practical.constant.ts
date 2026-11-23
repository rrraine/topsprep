/** The kinds of Practical Playground item — the UML/diagram kinds plus `CODE`. Mirrors the
 *  `PracticalKind` enum in `packages/db/schema.prisma`. */
export const PRACTICAL_KINDS = [
  'USE_CASE',
  'CLASS',
  'SEQUENCE',
  'ACTIVITY',
  'STATE',
  'ERD',
  'FLOWCHART',
  'OTHER_DIAGRAM',
  'CODE',
] as const;

export type PracticalKindValue = (typeof PRACTICAL_KINDS)[number];

/** Student-facing label for each practical kind. */
export const PRACTICAL_KIND_LABELS: Record<PracticalKindValue, string> = {
  USE_CASE: 'Use case diagram',
  CLASS: 'Class diagram',
  SEQUENCE: 'Sequence diagram',
  ACTIVITY: 'Activity diagram',
  STATE: 'State diagram',
  ERD: 'Entity relationship diagram',
  FLOWCHART: 'Flowchart',
  OTHER_DIAGRAM: 'Other diagram',
  CODE: 'Code',
};

/** True for every practical kind answered with a diagram (everything except `CODE`). */
export function isDiagramKind(kind: PracticalKindValue): boolean {
  return kind !== 'CODE';
}

/** Max length of a diagram answer's draw.io XML. */
export const DIAGRAM_ANSWER_MAX_CHARS = 90_000;

/** Max length of a code answer's source. */
export const CODE_ANSWER_MAX_CHARS = 10_000;

/** Languages a code answer may be written in. */
export const PRACTICAL_CODE_LANGUAGES = ['python', 'java', 'c', 'cpp', 'javascript'] as const;

export type PracticalCodeLanguage = (typeof PRACTICAL_CODE_LANGUAGES)[number];
