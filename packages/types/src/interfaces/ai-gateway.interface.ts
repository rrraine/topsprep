import type { ContentBankItemType } from './content-bank-item.interface.js';

/**
 * What a caller module (e.g. `student/`) hands the AI Gateway to generate a short per-item
 * explanation. Built only from this app's own authored item and the student's own answer —
 * never from externally-sourced TOPCIT exam material (design rule #2, SP1-86 AC #5).
 */
export interface ExplanationRequest {
  itemId: string;
  itemType: ContentBankItemType;
  question: string;
  /** multiple-choice: the correct option. Open-ended types: the model answer, if authored. */
  correctAnswer?: string;
  studentAnswer: string;
}

/**
 * The AI Gateway's result for one explanation request. `succeeded` is `false` only when the
 * upstream AI API timed out or failed — the Gateway never throws for this (SP1-86 AC #3), so
 * callers always get a usable `explanation` string, real or a static fallback.
 */
export interface ExplanationResult {
  succeeded: boolean;
  explanation: string;
}
