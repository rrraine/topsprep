import {
  buildQuestionChildRows,
  QuestionChildRowsError,
  type CreateContentBankItemInput,
} from '@topsprep/types';

export interface EditProblemOptions {
  /** True when the question never had an explanation (most existing Critical Thinking ones), so
   *  leaving it empty is not a reason to block Save. */
  allowEmptyExplanation: boolean;
}

/**
 * @description Why an edited question can't be saved yet, in words for the admin, or `null` when
 * it can. The question-bank rules themselves (answer key, sub-questions, `[Context]`) are the
 * server's own `buildQuestionChildRows`, so Save is only offered for what the server accepts.
 * @param input - The question as edited.
 * @param options - See `EditProblemOptions`.
 */
export function findEditProblem(
  input: CreateContentBankItemInput,
  { allowEmptyExplanation }: EditProblemOptions,
): string | null {
  if (!input.topicId?.trim()) return 'Choose a topic in the syllabus.';
  if (!input.question.trim()) return 'The question text is empty.';
  if (!allowEmptyExplanation && !input.aiExplanationText.trim()) {
    return 'Add an explanation: students see it after answering.';
  }
  try {
    buildQuestionChildRows(input);
    return null;
  } catch (caught) {
    if (caught instanceof QuestionChildRowsError) return caught.message;
    throw caught;
  }
}
