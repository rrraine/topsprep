import { describe, expect, it } from 'vitest';
import {
  describeQuestionBankEvent,
  type QuestionBankNoticeSubject,
} from './question-bank-notice.util.js';

const subject = (
  overrides: Partial<QuestionBankNoticeSubject> = {},
): QuestionBankNoticeSubject => ({
  question: 'Which normal form removes transitive dependencies?',
  topicName: 'Normalization',
  status: 'draft',
  ...overrides,
});

describe('describeQuestionBankEvent', () => {
  it('names the actor, status, question and topic for a new question', () => {
    expect(describeQuestionBankEvent('Ana Cruz', { kind: 'created', subject: subject() })).toEqual({
      title: 'Question added',
      body: 'Ana Cruz added a question as Draft.\n\n"Which normal form removes transitive dependencies?"\nTopic: Normalization',
    });
  });

  it('calls Under review → Published an approval', () => {
    const notice = describeQuestionBankEvent('Ben Reyes', {
      kind: 'status-changed',
      from: 'under-review',
      subject: subject({ status: 'published' }),
    });
    expect(notice.title).toBe('Question approved and published');
    expect(notice.body).toMatch(/^Ben Reyes moved a question from Under review to Published\./);
  });

  it('names the new status for other moves', () => {
    const notice = describeQuestionBankEvent('Ben Reyes', {
      kind: 'status-changed',
      from: 'draft',
      subject: subject({ status: 'under-review' }),
    });
    expect(notice.title).toBe('Question moved to Under review');
  });

  it('gives the reason for a rejection', () => {
    const notice = describeQuestionBankEvent('Ben Reyes', {
      kind: 'rejected',
      subject: subject({ status: 'draft' }),
      reason: 'The answer key names the wrong layer.',
    });
    expect(notice.title).toBe('Question rejected');
    expect(notice.body).toContain('Reason: The answer key names the wrong layer.');
  });

  it('keeps the deleted question readable, since it no longer exists', () => {
    const notice = describeQuestionBankEvent('Ana Cruz', {
      kind: 'deleted',
      subject: subject({ status: 'published' }),
    });
    expect(notice).toEqual({
      title: 'Question deleted',
      body: 'Ana Cruz deleted a Published question.\n\n"Which normal form removes transitive dependencies?"\nTopic: Normalization',
    });
  });

  it('says a published question was edited and is still live', () => {
    expect(
      describeQuestionBankEvent('Ana Cruz', {
        kind: 'edited',
        subject: subject({ status: 'published' }),
      }),
    ).toEqual({
      title: 'Published question edited',
      body: 'Ana Cruz edited a published question. It is still live.\n\n"Which normal form removes transitive dependencies?"\nTopic: Normalization',
    });
  });

  it('shortens a long question to an excerpt', () => {
    const notice = describeQuestionBankEvent('Ana Cruz', {
      kind: 'created',
      subject: subject({ question: `${'word '.repeat(60)}end` }),
    });
    const quoted = notice.body.split('"')[1];
    expect(quoted.length).toBeLessThanOrEqual(120);
    expect(quoted.endsWith('…')).toBe(true);
  });

  it('summarises an import as one notice with status counts and topics', () => {
    const notice = describeQuestionBankEvent('Ana Cruz', {
      kind: 'imported',
      subjects: [
        subject({ topicName: 'A', status: 'published' }),
        subject({ topicName: 'B', status: 'draft' }),
        subject({ topicName: 'C', status: 'published' }),
        subject({ topicName: 'D', status: 'under-review' }),
        subject({ topicName: 'A', status: 'draft' }),
      ],
    });
    expect(notice).toEqual({
      title: '5 questions imported',
      body: 'Ana Cruz imported 5 questions from a CSV file (2 Published, 1 Under review, 2 Draft).\n\nTopics: A, B, C and 1 more',
    });
  });
});

describe('describeQuestionBankEvent — bulk changes', () => {
  it('summarises a bulk move with its count, status and topics', () => {
    const notice = describeQuestionBankEvent('Ana Cruz', {
      kind: 'bulk-status-changed',
      to: 'under-review',
      subjects: [subject(), subject({ topicName: 'Joins' })],
    });
    expect(notice.title).toBe('2 questions moved to Under review');
    expect(notice.body).toContain('Ana Cruz moved 2 questions to Under review.');
    expect(notice.body).toContain('Topics: Normalization, Joins');
  });

  it('says "1 question" for a bulk delete of one, and counts the topics left out', () => {
    const one = describeQuestionBankEvent('Ana Cruz', {
      kind: 'bulk-deleted',
      subjects: [subject()],
    });
    expect(one.title).toBe('1 question deleted');

    const many = describeQuestionBankEvent('Ana Cruz', {
      kind: 'bulk-deleted',
      subjects: ['A', 'B', 'C', 'D', 'E'].map((topicName) => subject({ topicName })),
    });
    expect(many.body).toContain('Topics: A, B, C and 2 more');
  });
});
