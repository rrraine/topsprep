import type {
  ContentBankItemContent,
  ContentBankItemType,
  CreateContentBankItemInput,
  PracticeItemContext,
} from '@topsprep/types';

/** What the Edit form needs from a question, whichever list it came from. */
export interface EditableQuestion {
  question: string;
  context?: PracticeItemContext | null;
  explanation: string;
  type: ContentBankItemType;
  topic: { id: string; name: string };
  content: ContentBankItemContent;
}

/**
 * @description The question in the shape the Add Question form pre-fills from, for Edit.
 * @param item - The question being edited.
 * @param status - Kept as is: an edit never changes where the question is in review, and the form
 * hides the status in edit mode.
 */
export function toEditInput(
  item: EditableQuestion,
  status: CreateContentBankItemInput['status'],
): CreateContentBankItemInput {
  const { content } = item;
  return {
    question: item.question,
    context: item.context ?? null,
    topic: item.topic.name,
    topicId: item.topic.id,
    type: item.type,
    status,
    aiExplanationText: item.explanation,
    ...(content.type === 'multiple-choice'
      ? { options: content.options, correctAnswer: content.answer }
      : content.type === 'short-answer'
        ? { shortAnswer: content.shortAnswer }
        : content.type === 'description'
          ? { description: content.description }
          : {
              criticalThinking: content.criticalThinking,
              criticalThinkingScore: content.criticalThinkingScore,
              ...(content.practicalKind
                ? {
                    practicalKind: content.practicalKind,
                    ...(content.modelDiagramXml
                      ? { modelDiagramXml: content.modelDiagramXml }
                      : {}),
                  }
                : {}),
            }),
  };
}
