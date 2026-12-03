import { validateFreeTextResponse, type StudentPracticeItem } from '@topsprep/types';
import type { ExamQuestionView, MockExamSidebarQuestion } from '@topsprep/ui';
import { SIMULATION_ITEM_TYPE_LABEL } from '../app/constants/simulation-exam.constant';
import { isAnsweredSlot } from './simulation-exam';

/**
 * @description A Simulation Exam item in the Mock Exam question panel's shape: MCQ options as they
 * are; Short Answer, Descriptive and Critical Thinking through the one free-text input (blanks for
 * several answers, Question 1 | Question 2 tabs for sub-questions, told apart by `typeLabel` like
 * the Mock Exam does); diagram and code items as the practical inputs. Points are the item's
 * points on this paper.
 */
export function toExamQuestionView(item: StudentPracticeItem): ExamQuestionView {
  const content = item.content;
  const common = {
    id: item.id,
    points: item.maxPoints,
    typeLabel: SIMULATION_ITEM_TYPE_LABEL[content.type],
    context: item.context ?? null,
    prompt: item.question,
  };
  switch (content.type) {
    case 'multiple-choice':
      return { ...common, type: 'mcq', options: content.options };
    case 'diagram':
    case 'code':
      return { ...common, type: content.type, practicalKind: content.practicalKind };
    case 'short-answer':
      return {
        ...common,
        type: 'short-answer',
        ...(content.requiredCount > 1 ? { requiredCount: content.requiredCount } : {}),
      };
    case 'description':
    case 'critical-thinking':
      return {
        ...common,
        type: 'short-answer',
        ...(content.subQuestionCount ? { subQuestionCount: content.subQuestionCount } : {}),
      };
  }
}

/** One row of the question list: type label and the item's points on this paper. */
export function toSidebarQuestion(item: StudentPracticeItem): MockExamSidebarQuestion {
  return {
    id: item.id,
    typeLabel: SIMULATION_ITEM_TYPE_LABEL[item.content.type],
    points: item.maxPoints,
  };
}

/** Paper positions (0-based) of the slots that are answered (graded, or saved with feedback
 *  withheld). */
export function answeredIndexSet(
  slots: readonly { result: unknown | null; saved?: boolean }[],
): Set<number> {
  const indexes = new Set<number>();
  slots.forEach((slot, index) => {
    if (isAnsweredSlot(slot)) indexes.add(index);
  });
  return indexes;
}

/** Paper positions (0-based) of the flagged slots. */
export function flaggedIndexSet(slots: readonly { flagged: boolean }[]): Set<number> {
  const indexes = new Set<number>();
  slots.forEach((slot, index) => {
    if (slot.flagged) indexes.add(index);
  });
  return indexes;
}

/**
 * @description Whether a typed answer may be submitted: every blank filled for a Short Answer,
 * the server's own length floor met for Descriptive/Critical Thinking (every part, for a
 * multi-part item), and something drawn or written for a diagram or code item. MCQ submits on
 * the click itself, so it never uses this.
 */
export function canSubmitDraft(item: StudentPracticeItem, draft: string): boolean {
  const content = item.content;
  switch (content.type) {
    case 'multiple-choice':
      return draft.length > 0;
    case 'short-answer': {
      const count = Math.max(1, content.requiredCount);
      const blanks = count > 1 ? draft.split('\n') : [draft];
      return (
        blanks.length >= count && blanks.slice(0, count).every((blank) => blank.trim().length > 0)
      );
    }
    case 'description':
    case 'critical-thinking':
      return validateFreeTextResponse(draft, content.subQuestionCount).valid;
    case 'diagram':
    case 'code':
      return draft.trim().length > 0;
  }
}

/**
 * @description The answer card's status line: `undefined` while saving (the panel then shows its
 * own "Saving…"), nothing while unanswered (a typed draft is not saved until it is submitted),
 * "Checked" once feedback is showing, and "Answer saved" when feedback is held back until the end.
 */
export function simulationStatusLabel(slot: {
  result: unknown | null;
  saved?: boolean;
  pending: boolean;
}): string | undefined {
  if (slot.pending) return undefined;
  if (!isAnsweredSlot(slot)) return '';
  return slot.result ? 'Checked' : 'Answer saved';
}
