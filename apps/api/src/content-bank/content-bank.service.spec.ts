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
    options: [
      { id: 'A', text: 'Hiding internal state' },
      { id: 'B', text: 'Inheriting behavior' },
    ],
    correctAnswer: 'A',
    ...overrides,
  };
}

function setup(): {
  service: ContentBankService;
  questionCreate: ReturnType<typeof vi.fn>;
  draftCreate: ReturnType<typeof vi.fn>;
} {
  const questionCreate = vi.fn().mockResolvedValue({});
  const draftCreate = vi.fn().mockResolvedValue({});
  const prisma = {
    topic: { findUnique: vi.fn().mockResolvedValue(TOPIC_WITH_DOMAIN) },
    question: { create: questionCreate },
    questionDraft: { create: draftCreate },
  };
  return { service: new ContentBankService(prisma as never), questionCreate, draftCreate };
}

describe('ContentBankService.createItem', () => {
  it('creates a published multiple-choice Question with its MCQOption child row', async () => {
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
            correctAnswer: 'A',
          },
        },
      }),
    });
  });

  it('rejects multiple-choice with fewer than 2 options', async () => {
    const { service, questionCreate } = setup();
    await expect(
      service.createItem(mcqInput({ options: [{ id: 'A', text: 'x' }] })),
    ).rejects.toThrow(BadRequestException);
    expect(questionCreate).not.toHaveBeenCalled();
  });

  it('writes a QuestionDraft instead of a Question when status is not published', async () => {
    const { service, questionCreate, draftCreate } = setup();
    await service.createItem(mcqInput({ status: 'under-review' }));

    expect(questionCreate).not.toHaveBeenCalled();
    expect(draftCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({ status: 'PENDING' }),
    });
  });

  it('maps draft status to REJECTED', async () => {
    const { service, draftCreate } = setup();
    await service.createItem(mcqInput({ status: 'draft' }));

    expect(draftCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({ status: 'REJECTED' }),
    });
  });

  it('stores a Description item with its leniency/model-answer-text ModelAnswer row', async () => {
    const { service, questionCreate } = setup();
    await service.createItem(
      mcqInput({
        type: 'description',
        options: undefined,
        correctAnswer: undefined,
        description: { leniencyLevel: 'standard', modelAnswerText: 'Covers X, Y, Z.' },
      }),
    );

    expect(questionCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        type: 'DESCRIPTIVE',
        modelAnswer: {
          create: {
            modelText: { leniencyLevel: 'standard', modelAnswerText: 'Covers X, Y, Z.' },
          },
        },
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
        criticalThinking: { leniencyLevel: 'standard', modelAnswerText: 'Covers X, Y, Z.' },
        criticalThinkingScore: 60,
      }),
    );
    expect(questionCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({ type: 'CRITICAL_THINKING', criticalThinkingScore: 60 }),
    });

    await expect(
      service.createItem(
        mcqInput({
          type: 'critical-thinking',
          options: undefined,
          correctAnswer: undefined,
          criticalThinking: { leniencyLevel: 'standard', modelAnswerText: 'x' },
          criticalThinkingScore: 50,
        }),
      ),
    ).rejects.toThrow(BadRequestException);
  });
});

describe('ContentBankService.getExplanation', () => {
  it("returns the item's aiExplanationText when it has one", async () => {
    const findUnique = vi.fn().mockResolvedValue({ aiExplanationText: 'Because X is right.' });
    const service = new ContentBankService({ question: { findUnique } } as never);

    await expect(service.getExplanation('item-1')).resolves.toBe('Because X is right.');
  });

  it('returns null when the item has no matching row', async () => {
    const findUnique = vi.fn().mockResolvedValue(null);
    const service = new ContentBankService({ question: { findUnique } } as never);

    await expect(service.getExplanation('item-1')).resolves.toBeNull();
  });

  it('returns null instead of throwing when itemId is not a well-formed id', async () => {
    const findUnique = vi.fn().mockRejectedValue(new Error('Inconsistent column data'));
    const service = new ContentBankService({ question: { findUnique } } as never);

    await expect(service.getExplanation('not-a-uuid')).resolves.toBeNull();
  });
});
