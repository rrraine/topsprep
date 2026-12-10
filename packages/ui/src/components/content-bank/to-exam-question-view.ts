import { countSubQuestionParts, isDiagramKind, type ContentBankItemDetail } from '@topsprep/types';
import type { ExamQuestionView } from '../mock-exam/MockExamQuestionPanels';

/** The Mock Exam's name for each kind of question (same wording the Mock Exam paper uses). */
const TYPE_LABEL = {
  'multiple-choice': 'Multiple choice',
  'short-answer': 'Short answer',
  description: 'Descriptive',
  'critical-thinking': 'Critical thinking',
  diagram: 'Diagram design',
  code: 'Program design',
} as const;

/**
 * @description A Content Bank question in the shape the Mock Exam draws, so the Admin preview can
 * render it with the real `MockExamQuestion` panel. Mirrors how the Mock Exam builds a paper's
 * questions on the server, minus everything that is only known mid-attempt. It carries no answer
 * key: the panel never needs one.
 * @param detail - The question as the Admin View modal loads it.
 */
export function toExamQuestionView(detail: ContentBankItemDetail): ExamQuestionView {
  const { content } = detail;
  const common = {
    id: detail.id,
    points: detail.points,
    context: detail.context ?? null,
  };
  const prompt = detail.question;

  if (content.type === 'multiple-choice') {
    return {
      ...common,
      type: 'mcq',
      typeLabel: TYPE_LABEL['multiple-choice'],
      prompt,
      options: content.options,
    };
  }

  if (content.type === 'critical-thinking' && content.practicalKind) {
    const type = isDiagramKind(content.practicalKind) ? 'diagram' : 'code';
    return {
      ...common,
      type,
      typeLabel: TYPE_LABEL[type],
      practicalKind: content.practicalKind,
      prompt,
    };
  }

  const subQuestionCount =
    content.type === 'description' || content.type === 'critical-thinking'
      ? countSubQuestionParts(prompt)
      : 0;
  return {
    ...common,
    type: 'short-answer',
    typeLabel: TYPE_LABEL[content.type],
    prompt,
    ...(content.type === 'short-answer' && content.shortAnswer.answers.length > 1
      ? { requiredCount: content.shortAnswer.answers.length }
      : {}),
    ...(subQuestionCount > 0 ? { subQuestionCount } : {}),
  };
}
