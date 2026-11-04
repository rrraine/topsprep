import { BadRequestException } from '@nestjs/common';
import type { CreateContentBankItemInput } from '@topsprep/types';
import { describe, expect, it, vi } from 'vitest';
import { ContentBankService } from './content-bank.service.js';

const TOPIC_WITH_DOMAIN = {
  id: 'topic-1',
  subsectionId: 'sub-1',
  subsection: { section: { domainId: 1 } },
};

function mcqInput(overrides: Partial<CreateContentBankItemInput> = {}): CreateContentBankItemInput {
  return {
    question: 'What does encapsulation mean?',
    topic: 'Topic',
    topicId: 'topic-1',
    type: 'multiple-choice',
    status: 'published',
    aiExplanationText: 'It hides internal state.',
    options: ['Hiding internal state', 'Inheriting behavior'],
    correctAnswer: 'Hiding internal state',
    ...overrides,
  };
}

function setup(): {
  service: ContentBankService;
  questionCreate: ReturnType<typeof vi.fn>;
} {
  const questionCreate = vi.fn().mockResolvedValue({});
  const prisma = {
    topic: { findUnique: vi.fn().mockResolvedValue(TOPIC_WITH_DOMAIN) },
    question: { create: questionCreate },
  };
  return { service: new ContentBankService(prisma as never), questionCreate };
}

describe('ContentBankService.createItem', () => {
  it('creates a published multiple-choice Question with its MCQOption child row and a QuestionItem marker', async () => {
    const { service, questionCreate } = setup();
    await service.createItem(mcqInput());

    expect(questionCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        domainId: 1,
        topicId: 'topic-1',
        type: 'MULTIPLE_CHOICE',
        questionText: 'What does encapsulation mean?',
        aiExplanationText: 'It hides internal state.',
        criticalThinkingScore: null,
        mcqOption: {
          create: {
            options: mcqInput().options,
            correctAnswer: ['Hiding internal state'],
          },
        },
        questionItem: { create: {} },
      }),
    });
  });

  it('rejects multiple-choice with fewer than 2 options', async () => {
    const { service, questionCreate } = setup();
    await expect(service.createItem(mcqInput({ options: ['x'] }))).rejects.toThrow(
      BadRequestException,
    );
    expect(questionCreate).not.toHaveBeenCalled();
  });

  it('writes a Question with a QuestionDraft marker (not QuestionItem) when status is not published — proving draft content is no longer dropped', async () => {
    const { service, questionCreate } = setup();
    await service.createItem(mcqInput({ status: 'under-review' }));

    expect(questionCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        mcqOption: {
          create: {
            options: mcqInput().options,
            correctAnswer: ['Hiding internal state'],
          },
        },
        questionDraft: { create: { status: 'PENDING' } },
      }),
    });
  });

  it('maps draft status to REJECTED', async () => {
    const { service, questionCreate } = setup();
    await service.createItem(mcqInput({ status: 'draft' }));

    expect(questionCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({ questionDraft: { create: { status: 'REJECTED' } } }),
    });
  });

  it('stores a Short Answer item in MCQOption (empty options, the accepted answers as correctAnswer)', async () => {
    const { service, questionCreate } = setup();
    await service.createItem(
      mcqInput({
        type: 'short-answer',
        options: undefined,
        correctAnswer: undefined,
        shortAnswer: { answers: ['TCP', 'UDP', 'ICMP'] },
      }),
    );

    expect(questionCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        type: 'SHORT_ANSWER',
        mcqOption: { create: { options: [], correctAnswer: ['TCP', 'UDP', 'ICMP'] } },
        questionItem: { create: {} },
      }),
    });
  });

  it('stores a Description item with its model-answer-text ModelAnswer row', async () => {
    const { service, questionCreate } = setup();
    await service.createItem(
      mcqInput({
        type: 'description',
        options: undefined,
        correctAnswer: undefined,
        description: { modelAnswerText: 'Covers X, Y, Z.' },
      }),
    );

    expect(questionCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        type: 'DESCRIPTIVE',
        modelAnswer: {
          create: {
            modelText: ['Covers X, Y, Z.'],
          },
        },
        questionItem: { create: {} },
      }),
    });
  });

  it('stores a Critical Thinking item with its score, rejecting a score outside the tiers', async () => {
    const { service, questionCreate } = setup();
    await service.createItem(
      mcqInput({
        type: 'critical-thinking',
        options: undefined,
        correctAnswer: undefined,
        criticalThinking: { modelAnswerText: 'Covers X, Y, Z.' },
        criticalThinkingScore: 60,
      }),
    );
    expect(questionCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        type: 'CRITICAL_THINKING',
        criticalThinkingScore: 60,
        questionItem: { create: {} },
      }),
    });

    await expect(
      service.createItem(
        mcqInput({
          type: 'critical-thinking',
          options: undefined,
          correctAnswer: undefined,
          criticalThinking: { modelAnswerText: 'x' },
          criticalThinkingScore: 50,
        }),
      ),
    ).rejects.toThrow(BadRequestException);
  });
});

describe('ContentBankService published-only read filters', () => {
  it('getStudentItems filters on PUBLISHED_QUESTION_FILTER', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const service = new ContentBankService({ question: { findMany } } as never);

    await service.getStudentItems(['item-1']);

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ questionItem: { isNot: null } }),
      }),
    );
  });

  it('listMockExamCandidates filters on PUBLISHED_QUESTION_FILTER', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const service = new ContentBankService({ question: { findMany } } as never);

    await service.listMockExamCandidates();

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ questionItem: { isNot: null } }),
      }),
    );
  });
});

describe('ContentBankService.getExplanation', () => {
  it("returns the item's aiExplanationText when it has one", async () => {
    const findUnique = vi
      .fn()
      .mockResolvedValue({ question: { aiExplanationText: 'Because X is right.' } });
    const service = new ContentBankService({ questionItem: { findUnique } } as never);

    await expect(service.getExplanation('item-1')).resolves.toBe('Because X is right.');
  });

  it('returns null when the item has no matching row', async () => {
    const findUnique = vi.fn().mockResolvedValue(null);
    const service = new ContentBankService({ questionItem: { findUnique } } as never);

    await expect(service.getExplanation('item-1')).resolves.toBeNull();
  });

  it('returns null instead of throwing when itemId is not a well-formed id', async () => {
    const findUnique = vi.fn().mockRejectedValue(new Error('Inconsistent column data'));
    const service = new ContentBankService({ questionItem: { findUnique } } as never);

    await expect(service.getExplanation('not-a-uuid')).resolves.toBeNull();
  });
});
