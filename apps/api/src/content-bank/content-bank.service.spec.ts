import { BadRequestException, InternalServerErrorException } from '@nestjs/common';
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
    await service.createItem(mcqInput(), 'author-1');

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
    await expect(service.createItem(mcqInput({ options: ['x'] }), 'author-1')).rejects.toThrow(
      BadRequestException,
    );
    expect(questionCreate).not.toHaveBeenCalled();
  });

  it('writes a Question with a QuestionDraft marker (not QuestionItem) when status is not published — proving draft content is no longer dropped', async () => {
    const { service, questionCreate } = setup();
    await service.createItem(mcqInput({ status: 'under-review' }), 'author-1');

    expect(questionCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        mcqOption: {
          create: {
            options: mcqInput().options,
            correctAnswer: ['Hiding internal state'],
          },
        },
        questionDraft: {
          create: {
            status: 'PENDING',
            submittedBy: { connect: { id: 'author-1' } },
            submittedAt: expect.any(Date),
          },
        },
      }),
    });
  });

  it('saves a draft as DRAFT, with its author and no submitted time yet', async () => {
    const { service, questionCreate } = setup();
    await service.createItem(mcqInput({ status: 'draft' }), 'author-1');

    expect(questionCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        questionDraft: {
          create: {
            status: 'DRAFT',
            submittedBy: { connect: { id: 'author-1' } },
            submittedAt: null,
          },
        },
      }),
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
      'author-1',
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
      'author-1',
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
      'author-1',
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
        'author-1',
      ),
    ).rejects.toThrow(BadRequestException);
  });
});

describe('ContentBankService.createItem question-bank format', () => {
  const descriptionInput = (
    question: string,
    modelAnswerText: string,
  ): CreateContentBankItemInput =>
    mcqInput({
      question,
      type: 'description',
      options: undefined,
      correctAnswer: undefined,
      description: { modelAnswerText },
    });

  it('saves an image context block when the question refers to "[Context]"', async () => {
    const { service, questionCreate } = setup();
    await service.createItem(
      mcqInput({
        question: 'What relationship does the dashed line in the [Context] show?',
        context: { type: 'image', imageUrl: '/question-images/q1.png', altText: 'A UML diagram' },
      }),
      'author-1',
    );

    expect(questionCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        contextBlock: {
          create: {
            contextType: 'IMAGE',
            image: { create: { imagePath: '/question-images/q1.png', altText: 'A UML diagram' } },
          },
        },
      }),
    });
  });

  it('rejects a context block the question never refers to, and a "[Context]" with no block', async () => {
    const { service, questionCreate } = setup();
    await expect(
      service.createItem(
        mcqInput({ context: { type: 'text', markdown: '```java\nint x;\n```' } }),
        'author-1',
      ),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.createItem(mcqInput({ question: 'Which line in the [Context] fails?' }), 'author-1'),
    ).rejects.toThrow(BadRequestException);
    expect(questionCreate).not.toHaveBeenCalled();
  });

  it('rejects an image context without alt text or with an unsafe URL', async () => {
    const { service } = setup();
    const question = 'What does the [Context] show?';
    await expect(
      service.createItem(
        mcqInput({ question, context: { type: 'image', imageUrl: '/q.png', altText: ' ' } }),
        'author-1',
      ),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.createItem(
        mcqInput({
          question,
          context: { type: 'image', imageUrl: 'javascript:alert(1)', altText: 'x' },
        }),
        'author-1',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('stores one model answer per ///SUBQUESTIONS part', async () => {
    const { service, questionCreate } = setup();
    await service.createItem(
      descriptionInput(
        'Answer the following.\n\n///SUBQUESTIONS\n///(1)\nCompare A and B.\n///(2)\nExplain C.',
        'Question 1: A is fast.\n\nQuestion 2: C combines both.',
      ),
      'author-1',
    );

    expect(questionCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        modelAnswer: { create: { modelText: ['A is fast.', 'C combines both.'] } },
      }),
    });
  });

  it('rejects a multi-part question whose model answer has the wrong number of parts', async () => {
    const { service, questionCreate } = setup();
    await expect(
      service.createItem(
        descriptionInput(
          'Answer the following.\n\n///SUBQUESTIONS\n///(1)\nCompare A and B.\n///(2)\nExplain C.',
          'A is fast and C combines both.',
        ),
        'author-1',
      ),
    ).rejects.toThrow(BadRequestException);
    expect(questionCreate).not.toHaveBeenCalled();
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

describe('ContentBankService context block mapping', () => {
  const studentRow = (contextBlock: unknown) => ({
    id: 'item-1',
    topicId: 'topic-1',
    topic: { name: 'Topic' },
    domain: { code: 'M1', name: 'Software Development' },
    questionText: 'What does encapsulation mean?',
    type: 'MULTIPLE_CHOICE',
    criticalThinkingScore: null,
    mcqOption: {
      options: ['Hiding internal state', 'Inheriting behavior'],
      correctAnswer: ['Hiding internal state'],
    },
    modelAnswer: null,
    contextBlock,
  });

  it('getStudentItems returns null context for a question with no context block', async () => {
    const findMany = vi.fn().mockResolvedValue([studentRow(null)]);
    const service = new ContentBankService({ question: { findMany } } as never);

    const [item] = await service.getStudentItems(['item-1']);

    expect(item?.context).toBeNull();
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          contextBlock: { include: { image: true } },
        }),
      }),
    );
  });

  it('getStudentItems maps a TEXTCODE context block to markdown', async () => {
    const findMany = vi.fn().mockResolvedValue([
      studentRow({
        contextType: 'TEXTCODE',
        contextTextcode: '```java\nint x;\n```',
        image: null,
      }),
    ]);
    const service = new ContentBankService({ question: { findMany } } as never);

    const [item] = await service.getStudentItems(['item-1']);

    expect(item?.context).toEqual({ type: 'text', markdown: '```java\nint x;\n```' });
  });

  it('getStudentItems maps an IMAGE context block to imageUrl/altText', async () => {
    const findMany = vi.fn().mockResolvedValue([
      studentRow({
        contextType: 'IMAGE',
        contextTextcode: null,
        image: { imagePath: 'diagram.png', altText: 'A class diagram.' },
      }),
    ]);
    const service = new ContentBankService({ question: { findMany } } as never);

    const [item] = await service.getStudentItems(['item-1']);

    expect(item?.context).toEqual({
      type: 'image',
      imageUrl: 'diagram.png',
      altText: 'A class diagram.',
    });
  });

  it('getStudentItems throws (never serves silently broken data) on an IMAGE block with no image row', async () => {
    const findMany = vi
      .fn()
      .mockResolvedValue([
        studentRow({ contextType: 'IMAGE', contextTextcode: null, image: null }),
      ]);
    const service = new ContentBankService({ question: { findMany } } as never);

    await expect(service.getStudentItems(['item-1'])).rejects.toThrow(InternalServerErrorException);
  });

  it('getGradableItems also maps the context block (fed into the AI grading prompt)', async () => {
    const findMany = vi.fn().mockResolvedValue([
      {
        id: 'item-1',
        topicId: 'topic-1',
        type: 'MULTIPLE_CHOICE',
        questionText: 'What does encapsulation mean?',
        aiExplanationText: 'It hides internal state.',
        criticalThinkingScore: null,
        mcqOption: {
          options: ['Hiding internal state', 'Inheriting behavior'],
          correctAnswer: ['Hiding internal state'],
        },
        modelAnswer: null,
        contextBlock: {
          contextType: 'TEXTCODE',
          contextTextcode: 'See the snippet above.',
          image: null,
        },
      },
    ]);
    const service = new ContentBankService({ question: { findMany } } as never);

    const [item] = await service.getGradableItems(['item-1']);

    expect(item?.context).toEqual({ type: 'text', markdown: 'See the snippet above.' });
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
