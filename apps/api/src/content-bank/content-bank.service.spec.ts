import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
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

describe('ContentBankService.createItem practical questions', () => {
  const MODEL_XML =
    '<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>' +
    '<mxCell id="a" value="Student" vertex="1" parent="1"><mxGeometry as="geometry"/></mxCell>' +
    '<mxCell id="b" value="Course" vertex="1" parent="1"><mxGeometry as="geometry"/></mxCell>' +
    '</root></mxGraphModel>';
  const ONE_SHAPE_XML =
    '<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>' +
    '<mxCell id="a" value="Student" vertex="1" parent="1"><mxGeometry as="geometry"/></mxCell>' +
    '<mxCell id="b" value="" vertex="1" parent="1"><mxGeometry as="geometry"/></mxCell>' +
    '</root></mxGraphModel>';

  const practicalInput = (
    overrides: Partial<CreateContentBankItemInput> = {},
  ): CreateContentBankItemInput => ({
    question: 'Draw a class diagram for enrolment.',
    topic: 'Topic',
    topicId: 'topic-1',
    type: 'critical-thinking',
    status: 'draft',
    aiExplanationText: 'Shows the entities.',
    criticalThinking: { modelAnswerText: 'Student enrols in Course.' },
    criticalThinkingScore: 60,
    practicalKind: 'CLASS',
    modelDiagramXml: MODEL_XML,
    ...overrides,
  });

  it('stores practicalKind and modelDiagramXml for a diagram item', async () => {
    const { service, questionCreate } = setup();
    await service.createItem(practicalInput(), 'author-1');

    expect(questionCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        type: 'CRITICAL_THINKING',
        practicalKind: 'CLASS',
        criticalThinkingScore: 60,
        modelAnswer: {
          create: { modelText: ['Student enrols in Course.'], modelDiagramXml: MODEL_XML },
        },
        questionDraft: expect.anything(),
      }),
    });
  });

  it('stores a CODE item with its model code in modelText', async () => {
    const { service, questionCreate } = setup();
    await service.createItem(
      practicalInput({
        practicalKind: 'CODE',
        modelDiagramXml: undefined,
        criticalThinking: { modelAnswerText: 'print("hi")' },
      }),
      'author-1',
    );

    expect(questionCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        practicalKind: 'CODE',
        modelAnswer: { create: { modelText: ['print("hi")'] } },
      }),
    });
  });

  it('rejects practicalKind on a non-critical-thinking type', async () => {
    const { service, questionCreate } = setup();
    await expect(
      service.createItem(mcqInput({ practicalKind: 'CLASS' }), 'author-1'),
    ).rejects.toThrow(BadRequestException);
    expect(questionCreate).not.toHaveBeenCalled();
  });

  it('rejects a diagram item whose model has fewer than 2 labelled shapes', async () => {
    const { service, questionCreate } = setup();
    await expect(
      service.createItem(practicalInput({ modelDiagramXml: ONE_SHAPE_XML }), 'author-1'),
    ).rejects.toThrow(BadRequestException);
    expect(questionCreate).not.toHaveBeenCalled();
  });

  it('rejects modelDiagramXml on a CODE item', async () => {
    const { service, questionCreate } = setup();
    await expect(
      service.createItem(
        practicalInput({
          practicalKind: 'CODE',
          criticalThinking: { modelAnswerText: 'print("hi")' },
        }),
        'author-1',
      ),
    ).rejects.toThrow(BadRequestException);
    expect(questionCreate).not.toHaveBeenCalled();
  });
});

describe('ContentBankService practical reads and filter', () => {
  it('listItems with practicalKind=any returns only practical questions', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const count = vi.fn().mockResolvedValue(0);
    const service = new ContentBankService({ question: { findMany, count } } as never);

    await service.listItems({ page: 1, pageSize: 20, practicalKind: 'any' });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ practicalKind: { not: null } }),
      }),
    );
  });

  it('listItems with a specific practicalKind filters on it', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const count = vi.fn().mockResolvedValue(0);
    const service = new ContentBankService({ question: { findMany, count } } as never);

    await service.listItems({ page: 1, pageSize: 20, practicalKind: 'ERD' });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ practicalKind: 'ERD' }) }),
    );
  });

  it('listItems filters by several values, domain and search on the server', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const count = vi.fn().mockResolvedValue(0);
    const queryRaw = vi.fn().mockResolvedValue([]);
    const service = new ContentBankService({
      question: { findMany, count },
      $queryRaw: queryRaw,
    } as never);

    await service.listItems({
      page: 1,
      pageSize: 20,
      topic: ['A', 'B'],
      domain: [2, 3],
      type: ['multiple-choice', 'short-answer'],
      search: '  sql ',
    });

    const { where } = findMany.mock.calls[0]![0] as {
      where: {
        topic: unknown;
        domainId: unknown;
        type: unknown;
        AND: Array<{ OR?: unknown[] }>;
      };
    };
    expect(where.topic).toEqual({ name: { in: ['A', 'B'] } });
    expect(where.domainId).toEqual({ in: [2, 3] });
    expect(where.type).toEqual({ in: ['MULTIPLE_CHOICE', 'SHORT_ANSWER'] });
    // The trimmed search term is matched against both the question text and the topic name.
    expect(JSON.stringify(where.AND)).toContain('"contains":"sql"');
    expect(count).toHaveBeenCalledWith({ where });
  });

  it('listItems also matches the search term against the id, via a cast-to-text lookup', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const count = vi.fn().mockResolvedValue(0);
    const queryRaw = vi.fn().mockResolvedValue([{ id: 'abc123' }]);
    const service = new ContentBankService({
      question: { findMany, count },
      $queryRaw: queryRaw,
    } as never);

    await service.listItems({ page: 1, pageSize: 20, search: 'abc' });

    expect(queryRaw).toHaveBeenCalled();
    const { where } = findMany.mock.calls[0]![0] as { where: { AND: Array<{ OR?: unknown[] }> } };
    expect(JSON.stringify(where.AND)).toContain('"id":{"in":["abc123"]}');
  });

  it('listItems sorts by the chosen column, newest change first by default', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const count = vi.fn().mockResolvedValue(0);
    const service = new ContentBankService({ question: { findMany, count } } as never);

    await service.listItems({ page: 1, pageSize: 20 });
    await service.listItems({ page: 1, pageSize: 20, sortBy: 'topic', sortDir: 'asc' });

    expect(findMany.mock.calls[0]![0].orderBy).toEqual([{ updatedAt: 'desc' }, { id: 'desc' }]);
    expect(findMany.mock.calls[1]![0].orderBy).toEqual([
      { topic: { name: 'asc' } },
      { id: 'desc' },
    ]);
  });

  it('getItemDetail maps a diagram question with its practicalKind and model XML', async () => {
    const findUnique = vi.fn().mockResolvedValue({
      id: 'q1',
      questionText: 'Draw it',
      aiExplanationText: 'why',
      type: 'CRITICAL_THINKING',
      criticalThinkingScore: 60,
      practicalKind: 'CLASS',
      mcqOption: null,
      modelAnswer: { modelText: [], modelDiagramXml: '<mxGraphModel/>' },
      contextBlock: null,
      topic: { code: '1.1.1', name: 'T' },
      domain: { code: 'M1' },
      createdAt: new Date(),
      updatedAt: new Date(),
      questionItem: { id: 'i' },
      questionDraft: null,
      _count: { responses: 0, mockExamItems: 0 },
    });
    const service = new ContentBankService({ question: { findUnique } } as never);

    const detail = await service.getItemDetail('q1', 'admin-1');

    expect(detail.points).toBe(60);
    expect(detail.content).toMatchObject({
      type: 'critical-thinking',
      practicalKind: 'CLASS',
      modelDiagramXml: '<mxGraphModel/>',
    });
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

describe('ContentBankService simulation-question pool exclusion', () => {
  const EXCLUDED = { simulationExamItem: { is: null } };
  const pooled = (where: unknown): unknown => expect.objectContaining({ where });

  it('listMockExamCandidates leaves simulation questions out', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    await new ContentBankService({ question: { findMany } } as never).listMockExamCandidates();
    expect(findMany).toHaveBeenCalledWith(pooled(expect.objectContaining(EXCLUDED)));
  });

  it('listItemsCreatedSince leaves simulation questions out of the new-item notices', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    await new ContentBankService({ question: { findMany } } as never).listItemsCreatedSince(
      new Date(),
    );
    expect(findMany).toHaveBeenCalledWith(pooled(expect.objectContaining(EXCLUDED)));
  });

  it('getContentStats counts only pool questions', async () => {
    const count = vi.fn().mockResolvedValue(0);
    await new ContentBankService({
      question: { count },
      questionDraft: { count },
    } as never).getContentStats();
    expect(count).toHaveBeenCalledWith({
      where: { questionItem: { isNot: null }, ...EXCLUDED },
    });
  });

  it('getContentBankTotals counts only pool questions', async () => {
    const groupBy = vi.fn().mockResolvedValue([]);
    const findMany = vi.fn().mockResolvedValue([]);
    await new ContentBankService({
      question: { groupBy, findMany },
    } as never).getContentBankTotals();
    expect(groupBy).toHaveBeenCalledWith(pooled(expect.objectContaining(EXCLUDED)));
    expect(findMany).toHaveBeenCalledWith(pooled(expect.objectContaining(EXCLUDED)));
  });

  it('listTopicsWithItemCounts counts only pool questions per topic', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    await new ContentBankService({ topic: { findMany } } as never).listTopicsWithItemCounts();
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: {
          _count: {
            select: { questions: { where: { questionItem: { isNot: null }, ...EXCLUDED } } },
          },
        },
      }),
    );
  });

  it('listSyllabusTopicsInOrder and listLibraryTopics read only pool questions', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const service = new ContentBankService({ domain: { findMany } } as never);
    await service.listSyllabusTopicsInOrder();
    await service.listLibraryTopics();
    const serialized = findMany.mock.calls.map((call) => JSON.stringify(call[0]));
    expect(serialized).toHaveLength(2);
    for (const text of serialized) {
      expect(text).toContain('"simulationExamItem":{"is":null}');
    }
  });

  it('listTopicQuestions pages a single topic and reads only pool questions', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const count = vi.fn().mockResolvedValue(23);
    const findUniqueOrThrow = vi.fn().mockResolvedValue({ code: '1.1.1__SOFTWARE_REUSE' });
    const service = new ContentBankService({
      topic: { findUniqueOrThrow },
      question: { findMany, count },
    } as never);

    const result = await service.listTopicQuestions('topic-1', 3, 10);

    expect(findUniqueOrThrow).toHaveBeenCalledWith({
      where: { id: 'topic-1' },
      select: { code: true },
    });
    const { where, skip, take } = findMany.mock.calls[0]![0] as {
      where: Record<string, unknown>;
      skip: number;
      take: number;
    };
    expect(where).toMatchObject({ topicId: 'topic-1', simulationExamItem: { is: null } });
    expect(skip).toBe(20);
    expect(take).toBe(10);
    expect(count).toHaveBeenCalledWith({ where });
    expect(result).toMatchObject({ topicCode: '1.1.1__SOFTWARE_REUSE', items: [], total: 23 });
  });

  it('getStudentItems and getGradableItems still serve a simulation question', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const service = new ContentBankService({ question: { findMany } } as never);
    await service.getStudentItems(['sim-1']);
    await service.getGradableItems(['sim-1']);
    expect(findMany).toHaveBeenCalledTimes(2);
    for (const call of findMany.mock.calls) {
      expect(call[0].where).toEqual({ id: { in: ['sim-1'] }, questionItem: { isNot: null } });
    }
  });

  it('the admin list and review-queue reads still see simulation questions', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const count = vi.fn().mockResolvedValue(0);
    const service = new ContentBankService({ question: { findMany, count } } as never);
    await service.listItems({ page: 1, pageSize: 10 } as never);
    await service.listReviewDrafts();
    expect(findMany).toHaveBeenCalledTimes(2);
    for (const call of findMany.mock.calls) {
      expect(JSON.stringify(call[0].where)).not.toContain('simulationExamItem');
    }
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

describe('ContentBankService.updatePublishedContent', () => {
  function setupEdit(existing: unknown): {
    service: ContentBankService;
    questionUpdate: ReturnType<typeof vi.fn>;
    transaction: ReturnType<typeof vi.fn>;
  } {
    const questionUpdate = vi.fn().mockReturnValue('update-op');
    const transaction = vi.fn().mockResolvedValue([]);
    const prisma = {
      topic: {
        findUnique: vi.fn().mockResolvedValue({ ...TOPIC_WITH_DOMAIN, name: 'Encapsulation' }),
      },
      question: {
        findUnique: vi.fn().mockResolvedValue(existing),
        update: questionUpdate,
      },
      mCQOption: { deleteMany: vi.fn().mockReturnValue('op') },
      modelAnswer: { deleteMany: vi.fn().mockReturnValue('op') },
      contextBlock: { deleteMany: vi.fn().mockReturnValue('op') },
      $transaction: transaction,
    };
    return { service: new ContentBankService(prisma as never), questionUpdate, transaction };
  }

  const published = (responses = 0, mockExamItems = 0): unknown => ({
    type: 'MULTIPLE_CHOICE',
    questionItem: { id: 'q-1' },
    _count: { responses, mockExamItems },
  });

  it('replaces the content in place without touching a draft marker', async () => {
    const { service, questionUpdate, transaction } = setupEdit(published());
    const result = await service.updatePublishedContent('q-1', mcqInput({ question: 'New text?' }));

    expect(result).toEqual({ question: 'New text?', topicName: 'Encapsulation' });
    expect(transaction).toHaveBeenCalledTimes(1);
    const { data } = questionUpdate.mock.calls[0]![0] as { data: Record<string, unknown> };
    expect(data).toMatchObject({ questionText: 'New text?', type: 'MULTIPLE_CHOICE' });
    expect(data).not.toHaveProperty('questionDraft');
  });

  it('lets an answered question keep its type while its wording changes', async () => {
    const { service, transaction } = setupEdit(published(12, 1));
    await service.updatePublishedContent('q-1', mcqInput({ question: 'Reworded?' }));
    expect(transaction).toHaveBeenCalledTimes(1);
  });

  it("refuses a type change once students have answered it, since their answers wouldn't fit", async () => {
    const { service, transaction } = setupEdit(published(3, 0));
    await expect(
      service.updatePublishedContent(
        'q-1',
        mcqInput({
          type: 'short-answer',
          options: undefined,
          correctAnswer: undefined,
          shortAnswer: { answers: ['x'] },
        }),
      ),
    ).rejects.toThrow(ConflictException);
    expect(transaction).not.toHaveBeenCalled();
  });

  it('allows a type change while nobody has answered it', async () => {
    const { service, transaction } = setupEdit(published(0, 0));
    await service.updatePublishedContent(
      'q-1',
      mcqInput({
        type: 'short-answer',
        options: undefined,
        correctAnswer: undefined,
        shortAnswer: { answers: ['x'] },
      }),
    );
    expect(transaction).toHaveBeenCalledTimes(1);
  });

  it('sends a draft to the Review queue instead', async () => {
    const { service, transaction } = setupEdit({
      type: 'MULTIPLE_CHOICE',
      questionItem: null,
      _count: { responses: 0, mockExamItems: 0 },
    });
    await expect(service.updatePublishedContent('q-1', mcqInput())).rejects.toThrow(
      ConflictException,
    );
    expect(transaction).not.toHaveBeenCalled();
  });

  it('reports a question that does not exist', async () => {
    const { service } = setupEdit(null);
    await expect(service.updatePublishedContent('q-1', mcqInput())).rejects.toThrow(
      NotFoundException,
    );
  });
});

describe('ContentBankService.upsertItem', () => {
  function setupUpsert(existingTarget: unknown): {
    service: ContentBankService;
    questionCreate: ReturnType<typeof vi.fn>;
    questionUpdate: ReturnType<typeof vi.fn>;
    questionFindUnique: ReturnType<typeof vi.fn>;
  } {
    const questionCreate = vi.fn().mockResolvedValue({ id: 'new-id', questionText: 'Q' });
    const questionUpdate = vi.fn().mockReturnValue('update-op');
    const questionFindUnique = vi.fn().mockResolvedValue(existingTarget);
    const prisma = {
      topic: {
        findUnique: vi.fn().mockResolvedValue({ ...TOPIC_WITH_DOMAIN, name: 'Encapsulation' }),
      },
      question: { create: questionCreate, findUnique: questionFindUnique, update: questionUpdate },
      mCQOption: { deleteMany: vi.fn().mockReturnValue('op') },
      modelAnswer: { deleteMany: vi.fn().mockReturnValue('op') },
      contextBlock: { deleteMany: vi.fn().mockReturnValue('op') },
      $transaction: vi.fn().mockResolvedValue([]),
    };
    return {
      service: new ContentBankService(prisma as never),
      questionCreate,
      questionUpdate,
      questionFindUnique,
    };
  }

  it('creates a new question when no importKey is given, same as createItem', async () => {
    const { service, questionCreate } = setupUpsert(null);
    const result = await service.upsertItem(mcqInput(), 'author-1', true);

    expect(result.wasCreated).toBe(true);
    expect(questionCreate).toHaveBeenCalledWith({
      data: expect.not.objectContaining({ id: expect.anything() }),
    });
  });

  it("creates a question at the importKey's deterministic id when nothing exists there yet", async () => {
    const { service, questionCreate } = setupUpsert(null);
    const result = await service.upsertItem(mcqInput({ importKey: '1' }), 'author-1', true);

    expect(result.wasCreated).toBe(true);
    const { data } = questionCreate.mock.calls[0]![0] as { data: { id?: string } };
    expect(data.id).toBeDefined();
    // Same author + same key always resolves to the same id.
    const again = setupUpsert(null);
    await again.service.upsertItem(mcqInput({ importKey: '1' }), 'author-1', true);
    expect(again.questionCreate.mock.calls[0]![0].data.id).toBe(data.id);
  });

  it('blocks an Admin reviewer from creating a brand-new row straight as published, same as a single Add Question', async () => {
    const { service, questionCreate } = setupUpsert(null);
    await expect(
      service.upsertItem(mcqInput({ importKey: '1', status: 'published' }), 'author-1', false),
    ).rejects.toThrow(ForbiddenException);
    expect(questionCreate).not.toHaveBeenCalled();
  });

  it('updates an existing published question in place when importKey matches, without re-checking the create-as-published permission', async () => {
    const { service, questionUpdate, questionCreate } = setupUpsert({
      questionItem: { id: 'q-1' },
      questionDraft: null,
      type: 'MULTIPLE_CHOICE',
      _count: { responses: 0, mockExamItems: 0 },
    });
    const result = await service.upsertItem(
      mcqInput({ importKey: '1', question: 'Reworded?', status: 'draft' }),
      'author-1',
      false,
    );

    expect(result).toMatchObject({ wasCreated: false, status: 'published', question: 'Reworded?' });
    expect(questionCreate).not.toHaveBeenCalled();
    const { data } = questionUpdate.mock.calls[0]![0] as { data: Record<string, unknown> };
    expect(data).toMatchObject({ questionText: 'Reworded?' });
  });

  it("updates a matching draft's content without touching its review status, even if the file's status column says published", async () => {
    const { service, questionUpdate } = setupUpsert({
      questionItem: null,
      questionDraft: { status: 'PENDING' },
    });
    const result = await service.upsertItem(
      mcqInput({ importKey: '1', question: 'Reworded?', status: 'published' }),
      'author-1',
      true,
    );

    expect(result).toMatchObject({ wasCreated: false, status: 'under-review' });
    const { data } = questionUpdate.mock.calls[0]![0] as { data: Record<string, unknown> };
    expect(data).not.toHaveProperty('questionItem');
    expect(data).not.toHaveProperty('questionDraft.status');
  });
});
