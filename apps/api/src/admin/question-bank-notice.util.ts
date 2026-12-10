import type { ContentBankStatus } from '@topsprep/types';
import { CONTENT_BANK_STATUS_LABEL } from '../content-bank/index.js';

/** The question a change was about, as the notice names it. */
export interface QuestionBankNoticeSubject {
  question: string;
  topicName: string;
  status: ContentBankStatus;
}

/** One Content Bank change, as reported to the other admins. */
export type QuestionBankEvent =
  | { kind: 'created'; subject: QuestionBankNoticeSubject }
  | { kind: 'imported'; subjects: QuestionBankNoticeSubject[] }
  | { kind: 'status-changed'; subject: QuestionBankNoticeSubject; from: ContentBankStatus }
  | { kind: 'deleted'; subject: QuestionBankNoticeSubject }
  | { kind: 'bulk-status-changed'; subjects: QuestionBankNoticeSubject[]; to: ContentBankStatus }
  | { kind: 'bulk-deleted'; subjects: QuestionBankNoticeSubject[] }
  | { kind: 'rejected'; subject: QuestionBankNoticeSubject; reason: string }
  | { kind: 'edited'; subject: QuestionBankNoticeSubject };

/** Longest question excerpt quoted in a notice, so a long stem doesn't flood the bell. */
const QUESTION_EXCERPT_LENGTH = 120;
/** How many topics an import notice names before summarising the rest. */
const IMPORT_TOPICS_NAMED = 3;
const STATUS_ORDER: ContentBankStatus[] = ['published', 'under-review', 'draft'];

function excerpt(question: string): string {
  const flat = question.replace(/\s+/g, ' ').trim();
  return flat.length <= QUESTION_EXCERPT_LENGTH
    ? flat
    : `${flat.slice(0, QUESTION_EXCERPT_LENGTH - 1).trimEnd()}…`;
}

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

/** The quoted question and its topic, which every single-question notice ends with. */
function describeSubject(subject: QuestionBankNoticeSubject): string {
  return `"${excerpt(subject.question)}"\nTopic: ${subject.topicName}`;
}

/** "Topics: A, B, C and 2 more" for a notice about several questions. */
function describeTopics(subjects: QuestionBankNoticeSubject[]): string {
  const topics = [...new Set(subjects.map((subject) => subject.topicName))];
  const rest = topics.length - IMPORT_TOPICS_NAMED;
  return `Topics: ${topics.slice(0, IMPORT_TOPICS_NAMED).join(', ')}${rest > 0 ? ` and ${rest} more` : ''}`;
}

/**
 * @description The title and message other admins see for one Content Bank change. Every notice
 * names who made it, so it reads on its own in the bell's detail view without opening the
 * question (which may no longer exist, e.g. after a delete).
 * @param actorName - The admin who made the change.
 * @param event - What changed.
 */
export function describeQuestionBankEvent(
  actorName: string,
  event: QuestionBankEvent,
): { title: string; body: string } {
  switch (event.kind) {
    case 'created':
      return {
        title: 'Question added',
        body: `${actorName} added a question as ${CONTENT_BANK_STATUS_LABEL[event.subject.status]}.\n\n${describeSubject(event.subject)}`,
      };
    case 'status-changed': {
      const to = CONTENT_BANK_STATUS_LABEL[event.subject.status];
      const approved = event.from === 'under-review' && event.subject.status === 'published';
      return {
        title: approved ? 'Question approved and published' : `Question moved to ${to}`,
        body: `${actorName} moved a question from ${CONTENT_BANK_STATUS_LABEL[event.from]} to ${to}.\n\n${describeSubject(event.subject)}`,
      };
    }
    case 'rejected':
      return {
        title: 'Question rejected',
        body: `${actorName} sent a question back to its author.\n\nReason: ${event.reason}\n\n${describeSubject(event.subject)}`,
      };
    case 'edited':
      return {
        title: 'Published question edited',
        body: `${actorName} edited a published question. It is still live.\n\n${describeSubject(event.subject)}`,
      };
    case 'deleted':
      return {
        title: 'Question deleted',
        body: `${actorName} deleted a ${CONTENT_BANK_STATUS_LABEL[event.subject.status]} question.\n\n${describeSubject(event.subject)}`,
      };
    case 'bulk-status-changed': {
      const to = CONTENT_BANK_STATUS_LABEL[event.to];
      return {
        title: `${plural(event.subjects.length, 'question')} moved to ${to}`,
        body: `${actorName} moved ${plural(event.subjects.length, 'question')} to ${to}.\n\n${describeTopics(event.subjects)}`,
      };
    }
    case 'bulk-deleted':
      return {
        title: `${plural(event.subjects.length, 'question')} deleted`,
        body: `${actorName} deleted ${plural(event.subjects.length, 'question')}.\n\n${describeTopics(event.subjects)}`,
      };
    case 'imported': {
      const { subjects } = event;
      const topics = [...new Set(subjects.map((subject) => subject.topicName))];
      const named = topics.slice(0, IMPORT_TOPICS_NAMED).join(', ');
      const rest = topics.length - IMPORT_TOPICS_NAMED;
      const statuses = STATUS_ORDER.map((status) => ({
        status,
        count: subjects.filter((subject) => subject.status === status).length,
      }))
        .filter(({ count }) => count > 0)
        .map(({ status, count }) => `${count} ${CONTENT_BANK_STATUS_LABEL[status]}`)
        .join(', ');
      return {
        title: `${plural(subjects.length, 'question')} imported`,
        body: `${actorName} imported ${plural(subjects.length, 'question')} from a CSV file (${statuses}).\n\nTopics: ${named}${rest > 0 ? ` and ${rest} more` : ''}`,
      };
    }
  }
}
