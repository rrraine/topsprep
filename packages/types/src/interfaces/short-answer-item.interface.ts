/**
 * Short Answer content — Identification style only (the candidates/blanks the student must name
 * are already spelled out in the question text itself, e.g. "Choose the right term for Ⓐ, Ⓑ, Ⓒ").
 * Lives in `MCQOption.correctAnswer`, one accepted answer per blank, matched positionally and
 * exactly against the student's entries — no fuzzy/alias matching (that was only needed for
 * open-recall answers, which this format doesn't have).
 */
export interface ShortAnswerContentData {
  answers: string[];
}
