/** Exact number of test cases a Coding item's uploaded JSON file must contain — the authoring
 *  UI's checker rejects any other count rather than silently accepting a partial/padded set. */
export const CODING_TEST_CASE_COUNT = 25;

/** Inclusive bounds on `CodingContentData.totalScore` and `DiagramContentData.totalScore` —
 *  Performance tasks are worth 40–100 points, admin-set per item rather than the fixed amount
 *  other item types use. */
export const MIN_CODING_TOTAL_SCORE = 40;
export const MAX_CODING_TOTAL_SCORE = 100;

/** Cap on a UML/Diagram reference diagram's text (and a submitted `diagramXml`) — keeps a create
 *  request under Express's default 100kb JSON body limit. */
export const MAX_REFERENCE_DIAGRAM_CHARS = 90_000;

/** Upload extensions accepted as a reference diagram, and the format each one maps to. Anything
 *  else (PDF, DOCX, images…) is rejected by the Add Question modal. */
export const REFERENCE_DIAGRAM_EXTENSIONS: Readonly<Record<string, 'drawio' | 'mermaid'>> = {
  '.xml': 'drawio',
  '.drawio': 'drawio',
  '.mmd': 'mermaid',
  '.mermaid': 'mermaid',
};
