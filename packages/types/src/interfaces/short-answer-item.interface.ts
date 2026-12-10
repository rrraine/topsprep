/**
 * Short Answer content — Identification style only (the candidates/blanks the student must name
 * are already spelled out in the question text itself, e.g. "Choose the right term for Ⓐ, Ⓑ, Ⓒ").
 * Lives in `MCQOption.correctAnswer`, one accepted answer per blank, matched positionally and
 * exactly against the student's entries — no fuzzy/alias matching (that was only needed for
 * open-recall answers, which this format doesn't have).
 */
export interface ShortAnswerContentData {
  answers: string[];
  /**
   * Set by the server (never stored) for a fill-in-the-blank code question, i.e. a Critical
   * Thinking item with `practicalKind` `CODE` whose answer key has one entry per blank. The
   * blanks are then matched as code: case-sensitive, symbols kept, whitespace ignored — the usual
   * text normalizer would erase answers like `<=` or `%`.
   */
  codeBlanks?: boolean;
}
