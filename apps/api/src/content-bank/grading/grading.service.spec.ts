import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { AiGatewayService } from '../../ai-gateway/index.js';
import { GradingService, type GradableItem } from './grading.service.js';
import { readGradableContent, type QuestionContentRow } from './item-content.util.js';

const mcqOption = (
  options: string[],
  correctAnswer: string[],
): QuestionContentRow['mcqOption'] => ({ options, correctAnswer });

const modelAnswer = (modelText: string): QuestionContentRow['modelAnswer'] => ({
  modelText: [modelText],
});

const item = (row: QuestionContentRow): GradableItem => ({
  question: 'Q?',
  context: null,
  content: readGradableContent(row),
});

describe('GradingService', () => {
  let service: GradingService;
  let ai: {
    gradeWithRubric: ReturnType<typeof vi.fn>;
    gradeWithRubricParts: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    ai = { gradeWithRubric: vi.fn(), gradeWithRubricParts: vi.fn() };
    const module: TestingModule = await Test.createTestingModule({
      providers: [GradingService, { provide: AiGatewayService, useValue: ai }],
    }).compile();
    service = module.get(GradingService);
  });

  it('grades MCQ all-or-nothing for 5 points without the AI', async () => {
    const mcq = item({
      type: 'MULTIPLE_CHOICE',
      criticalThinkingScore: null,
      mcqOption: mcqOption(['x', 'y'], ['y']),
      modelAnswer: null,
    });

    const right = await service.grade(mcq, { type: 'multiple-choice', selectedOptionId: 'y' });
    const wrong = await service.grade(mcq, { type: 'multiple-choice', selectedOptionId: 'x' });

    expect(right).toMatchObject({
      status: 'graded',
      pointsAwarded: 5,
      maxPoints: 5,
      isCorrect: true,
    });
    expect(wrong).toMatchObject({ pointsAwarded: 0, isCorrect: false });
    expect(ai.gradeWithRubric).not.toHaveBeenCalled();
  });

  describe('Short Answer', () => {
    it('grades exact-match, position by position, without the AI', async () => {
      const shortAnswer = item({
        type: 'SHORT_ANSWER',
        criticalThinkingScore: null,
        mcqOption: mcqOption([], ['TCP', 'UDP', 'ICMP']),
        modelAnswer: null,
      });

      const result = await service.grade(shortAnswer, {
        type: 'short-answer',
        answers: ['TCP', 'UDP', 'ICMP'],
      });

      expect(result).toMatchObject({
        status: 'graded',
        pointsAwarded: 10,
        maxPoints: 10,
        isCorrect: true,
        methods: ['exact-match'],
      });
      expect(ai.gradeWithRubric).not.toHaveBeenCalled();
    });

    it('gives partial credit per matched position', async () => {
      const shortAnswer = item({
        type: 'SHORT_ANSWER',
        criticalThinkingScore: null,
        mcqOption: mcqOption([], ['TCP', 'UDP', 'ICMP']),
        modelAnswer: null,
      });

      const result = await service.grade(shortAnswer, {
        type: 'short-answer',
        answers: ['TCP', 'wrong', 'ICMP'],
      });

      expect(result).toMatchObject({ pointsAwarded: 6.67, isCorrect: false });
    });
  });

  it('scores Description through the static rubric at one fixed standard', async () => {
    ai.gradeWithRubric.mockResolvedValue({
      succeeded: true,
      criteria: [
        { id: 'conceptual-accuracy', matchPercent: 100 },
        { id: 'completeness', matchPercent: 100 },
        { id: 'application-justification', matchPercent: 100 },
        { id: 'clarity-organization', matchPercent: 100 },
      ],
      feedback: 'Well argued.',
    });

    const result = await service.grade(
      item({
        type: 'DESCRIPTIVE',
        criticalThinkingScore: null,
        mcqOption: null,
        modelAnswer: modelAnswer('Model explanation'),
      }),
      { type: 'description', text: 'An answer with enough words to pass the length check' },
    );

    expect(ai.gradeWithRubric).toHaveBeenCalledWith(
      expect.objectContaining({ modelAnswer: 'Model explanation' }),
    );
    expect(ai.gradeWithRubric.mock.calls[0]![0]).not.toHaveProperty('leniency');
    expect(result).toMatchObject({ pointsAwarded: 30, maxPoints: 30, isCorrect: true });
  });

  it('grades Description against the question’s own custom rubric when it has one', async () => {
    ai.gradeWithRubric.mockResolvedValue({
      succeeded: true,
      criteria: [
        { id: 'custom-a', matchPercent: 100 },
        { id: 'custom-b', matchPercent: 50 },
      ],
      feedback: null,
    });
    const customRubric = [
      {
        id: 'custom-a',
        label: 'Custom A',
        weightPercent: 70,
        levels: {
          excellent: 'x',
          satisfactory: 'x',
          unsatisfactory: 'x',
          poor: 'x',
          incorrect: 'x',
        },
      },
      {
        id: 'custom-b',
        label: 'Custom B',
        weightPercent: 30,
        levels: {
          excellent: 'x',
          satisfactory: 'x',
          unsatisfactory: 'x',
          poor: 'x',
          incorrect: 'x',
        },
      },
    ];

    const result = await service.grade(
      item({
        type: 'DESCRIPTIVE',
        criticalThinkingScore: null,
        mcqOption: null,
        modelAnswer: {
          modelText: ['Model explanation'],
          modelDiagramXml: null,
          rubric: customRubric,
        },
      }),
      { type: 'description', text: 'An answer with enough words to pass the length check' },
    );

    // The AI only ever sees the question's own custom criteria, never the default ids.
    const sentCriteria = ai.gradeWithRubric.mock.calls[0]![0].criteria;
    expect(sentCriteria.map((c: { id: string }) => c.id)).toEqual(['custom-a', 'custom-b']);
    // 70% weight at 100% match (21) + 30% weight at 50% match → unsatisfactory credit 0.5 (4.5) = 25.5
    expect(result).toMatchObject({ pointsAwarded: 25.5, maxPoints: 30 });
  });

  it('scores Critical Thinking through the Description rubric against its own admin-set score', async () => {
    ai.gradeWithRubric.mockResolvedValue({
      succeeded: true,
      criteria: [
        { id: 'conceptual-accuracy', matchPercent: 100 },
        { id: 'completeness', matchPercent: 100 },
        { id: 'application-justification', matchPercent: 100 },
        { id: 'clarity-organization', matchPercent: 100 },
      ],
      feedback: null,
    });

    const result = await service.grade(
      item({
        type: 'CRITICAL_THINKING',
        criticalThinkingScore: 80,
        mcqOption: null,
        modelAnswer: modelAnswer('Model explanation'),
      }),
      { type: 'critical-thinking', text: 'An answer with enough words to pass the length check' },
    );

    expect(result).toMatchObject({ pointsAwarded: 80, maxPoints: 80, isCorrect: true });
  });

  it('leaves an AI-only grade ungraded (never guessed) when the AI fails', async () => {
    ai.gradeWithRubric.mockResolvedValue({ succeeded: false, criteria: [], feedback: null });

    const result = await service.grade(
      item({
        type: 'DESCRIPTIVE',
        criticalThinkingScore: null,
        mcqOption: null,
        modelAnswer: modelAnswer('m'),
      }),
      { type: 'description', text: 'A long enough analysis to clear the length check' },
    );

    expect(result).toMatchObject({
      status: 'ungraded',
      pointsAwarded: null,
      isCorrect: null,
      maxPoints: 30,
    });
  });

  describe('deterministic too-short gate (Description/Critical Thinking)', () => {
    const descriptive = (modelText: string[]) =>
      item({
        type: 'DESCRIPTIVE',
        criticalThinkingScore: null,
        mcqOption: null,
        modelAnswer: { modelText },
      });

    it.each([
      ['fewer than 5 words', 'Too short answer'],
      // 5 words, but only 9 characters once trimmed — the char floor catches what the word
      // count alone would miss.
      ['fewer than 10 characters', 'a b c d e'],
    ])('rejects %s without calling the AI', async (_label, text) => {
      const result = await service.grade(descriptive(['Model explanation']), {
        type: 'description',
        text,
      });

      expect(ai.gradeWithRubric).not.toHaveBeenCalled();
      expect(result).toMatchObject({
        status: 'graded',
        pointsAwarded: 0,
        maxPoints: 30,
        isCorrect: false,
        methods: ['too-short'],
      });
      expect(result.feedback).not.toBeNull();
    });

    it('rejects Critical Thinking the same way, against its own max points', async () => {
      const result = await service.grade(
        item({
          type: 'CRITICAL_THINKING',
          criticalThinkingScore: 60,
          mcqOption: null,
          modelAnswer: modelAnswer('m'),
        }),
        { type: 'critical-thinking', text: 'short' },
      );

      expect(ai.gradeWithRubric).not.toHaveBeenCalled();
      expect(result).toMatchObject({ pointsAwarded: 0, maxPoints: 60, methods: ['too-short'] });
    });

    it('rejects a single-part answer entirely when it never splits into subquestions', async () => {
      const result = await service.grade(descriptive(['model']), {
        type: 'description',
        text: 'short',
      });

      expect(ai.gradeWithRubric).not.toHaveBeenCalled();
      expect(result).toMatchObject({ pointsAwarded: 0, methods: ['too-short'] });
    });

    it('grades only the subquestions that clear the floor, scoring a blank one 0 without AI', async () => {
      ai.gradeWithRubric.mockResolvedValue({
        succeeded: true,
        criteria: [
          { id: 'conceptual-accuracy', matchPercent: 100 },
          { id: 'completeness', matchPercent: 100 },
          { id: 'application-justification', matchPercent: 100 },
          { id: 'clarity-organization', matchPercent: 100 },
        ],
        feedback: 'Solid first part.',
      });

      const result = await service.grade(
        descriptive(['first model answer', 'second model answer']),
        {
          type: 'description',
          text: 'Question 1:\nA full, well-developed answer for the first part\n\nQuestion 2:\n',
        },
      );

      // Only the cleared subquestion (1) reaches the AI — the blank one (2) never does.
      expect(ai.gradeWithRubric).toHaveBeenCalledTimes(1);
      expect(ai.gradeWithRubric.mock.calls[0]![0]).toMatchObject({
        modelAnswer: 'first model answer',
        studentAnswer: 'A full, well-developed answer for the first part',
      });
      // Each subquestion is worth half the item's 30 points (15) — part 1 earns full credit, part
      // 2 earns 0, so the combined score is 15, not the full 30.
      expect(result).toMatchObject({
        status: 'graded',
        pointsAwarded: 15,
        maxPoints: 30,
        isCorrect: false,
        methods: expect.arrayContaining(['ai-rubric', 'too-short']),
      });
      expect(result.feedback).toContain('Question 1: Solid first part.');
      expect(result.feedback).toContain('Question 2:');
    });

    const fullPart = {
      criteria: [
        { id: 'conceptual-accuracy', matchPercent: 100 },
        { id: 'completeness', matchPercent: 100 },
        { id: 'application-justification', matchPercent: 100 },
        { id: 'clarity-organization', matchPercent: 100 },
      ],
      feedback: null,
    };
    const twoPartAnswer = {
      type: 'description' as const,
      text:
        'Question 1:\nA full, well-developed answer for the first part\n\n' +
        'Question 2:\nA full, well-developed answer for the second part',
    };

    it('grades a multi-part answer in ONE AI request carrying every part', async () => {
      ai.gradeWithRubricParts.mockResolvedValue({
        succeeded: true,
        parts: [fullPart, fullPart],
      });

      const result = await service.grade(
        descriptive(['first model answer', 'second model answer']),
        twoPartAnswer,
      );

      // N subquestions -> one request, not N: less quota used, fewer chances to fail.
      expect(ai.gradeWithRubric).not.toHaveBeenCalled();
      expect(ai.gradeWithRubricParts).toHaveBeenCalledTimes(1);
      const request = ai.gradeWithRubricParts.mock.calls[0]![0] as {
        question: string;
        parts: Array<{ modelAnswer: string; studentAnswer: string }>;
      };
      expect(request.question).not.toContain('Grade sub-question');
      expect(request.parts).toMatchObject([
        {
          modelAnswer: 'first model answer',
          studentAnswer: 'A full, well-developed answer for the first part',
        },
        {
          modelAnswer: 'second model answer',
          studentAnswer: 'A full, well-developed answer for the second part',
        },
      ]);
      // Each part's rubric is worth half of the item's total (30 / 2 = 15 each) so the combined
      // score still caps at the item's full 30, not double-counted.
      expect(result).toMatchObject({ pointsAwarded: 30, maxPoints: 30, methods: ['ai-rubric'] });
      expect(result.rubric).toHaveLength(8);
    });

    it('leaves the whole multi-part answer ungraded when the batched request fails', async () => {
      ai.gradeWithRubricParts.mockResolvedValue({
        succeeded: false,
        parts: [],
        failure: 'quota',
      });

      const result = await service.grade(
        descriptive(['first model answer', 'second model answer']),
        twoPartAnswer,
      );

      expect(ai.gradeWithRubricParts).toHaveBeenCalledTimes(1);
      expect(result).toMatchObject({ status: 'ungraded', pointsAwarded: null, isCorrect: null });
    });

    it('treats a reply with the wrong number of parts as ungraded, never a guessed score', async () => {
      ai.gradeWithRubricParts.mockResolvedValue({ succeeded: true, parts: [fullPart] });

      const result = await service.grade(
        descriptive(['first model answer', 'second model answer']),
        twoPartAnswer,
      );

      expect(result).toMatchObject({ status: 'ungraded' });
    });
  });

  describe('practical diagram and code items', () => {
    const modelXml =
      '<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>' +
      '<mxCell id="2" value="Customer" vertex="1" parent="1"/></root></mxGraphModel>';
    const studentXml =
      '<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>' +
      '<mxCell id="2" value="Client" vertex="1" parent="1"/></root></mxGraphModel>';
    const blankXml =
      '<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/></root></mxGraphModel>';
    const diagramItem = (): GradableItem =>
      item({
        type: 'CRITICAL_THINKING',
        practicalKind: 'CLASS',
        criticalThinkingScore: 60,
        mcqOption: null,
        modelAnswer: { modelText: ['notes'], modelDiagramXml: modelXml },
      });
    const codeItem = (): GradableItem =>
      item({
        type: 'CRITICAL_THINKING',
        practicalKind: 'CODE',
        criticalThinkingScore: 80,
        mcqOption: null,
        modelAnswer: { modelText: ['def model_fn(): return 1'], modelDiagramXml: null },
      });
    const fullMarks = (ids: string[]) => ({
      succeeded: true,
      criteria: ids.map((id) => ({ id, matchPercent: 100 })),
      feedback: 'Good.',
    });

    it('grades a diagram by sending both diagrams as Mermaid text', async () => {
      ai.gradeWithRubric.mockResolvedValue(
        fullMarks(['elements-actors', 'relationships', 'notation', 'scenario-fit']),
      );

      const result = await service.grade(diagramItem(), { type: 'diagram', xml: studentXml });

      const request = ai.gradeWithRubric.mock.calls[0]![0] as {
        itemKind: string;
        modelAnswer: string;
        studentAnswer: string;
      };
      expect(request.itemKind).toBe('Diagram Design');
      expect(request.modelAnswer).toContain('Customer');
      expect(request.studentAnswer).toContain('Client');
      expect(request.modelAnswer).not.toContain('<mxCell');
      expect(request.studentAnswer).not.toContain('<mxCell');
      expect(result).toMatchObject({ pointsAwarded: 60, maxPoints: 60, isCorrect: true });
    });

    it('grades code by sending model and student source', async () => {
      ai.gradeWithRubric.mockResolvedValue(
        fullMarks([
          'logic-correctness',
          'design-structure',
          'completeness-edge-cases',
          'readability',
        ]),
      );

      const result = await service.grade(codeItem(), {
        type: 'code',
        code: 'def student_fn(): return 1',
        language: 'python',
      });

      const request = ai.gradeWithRubric.mock.calls[0]![0] as {
        itemKind: string;
        modelAnswer: string;
        studentAnswer: string;
        context?: string;
      };
      expect(request.itemKind).toBe('Program Design / Coding');
      expect(request.modelAnswer).toContain('def model_fn(): return 1');
      expect(request.studentAnswer).toContain('def student_fn(): return 1');
      expect(request.context).toBe('Language: python');
      expect(result).toMatchObject({ pointsAwarded: 80, maxPoints: 80 });
    });

    it('scores a blank canvas 0 as too-short without calling the AI', async () => {
      const result = await service.grade(diagramItem(), { type: 'diagram', xml: blankXml });

      expect(result).toMatchObject({ pointsAwarded: 0, methods: ['too-short'] });
      expect(ai.gradeWithRubric).not.toHaveBeenCalled();
    });

    it('scores comment-only code 0 as too-short without calling the AI', async () => {
      const result = await service.grade(codeItem(), {
        type: 'code',
        code: '# todo\n// nothing yet\n',
        language: 'python',
      });

      expect(result).toMatchObject({ pointsAwarded: 0, methods: ['too-short'] });
      expect(ai.gradeWithRubric).not.toHaveBeenCalled();
    });

    it('leaves the result ungraded when the AI fails', async () => {
      ai.gradeWithRubric.mockResolvedValue({ succeeded: false, criteria: [], feedback: null });

      const result = await service.grade(diagramItem(), { type: 'diagram', xml: studentXml });

      expect(result).toMatchObject({ status: 'ungraded', pointsAwarded: null, maxPoints: 60 });
    });

    it('computes points server-side from criterion matches', async () => {
      ai.gradeWithRubric.mockResolvedValue({
        succeeded: true,
        criteria: [
          { id: 'logic-correctness', matchPercent: 100 },
          { id: 'design-structure', matchPercent: 0 },
          { id: 'completeness-edge-cases', matchPercent: 0 },
          { id: 'readability', matchPercent: 0 },
        ],
        feedback: null,
        pointsAwarded: 80,
      });

      const result = await service.grade(codeItem(), {
        type: 'code',
        code: 'def student_fn(): return 1',
        language: 'python',
      });

      // 40% of 80 pts; the AI's own claimed total is ignored.
      expect(result).toMatchObject({ pointsAwarded: 32, isCorrect: false });
    });
  });
  describe('per-paper points override (Simulation Exam)', () => {
    const fullCriteria = [
      { id: 'conceptual-accuracy', matchPercent: 100 },
      { id: 'completeness', matchPercent: 100 },
      { id: 'application-justification', matchPercent: 100 },
      { id: 'clarity-organization', matchPercent: 100 },
    ];

    it('scores an MCQ out of the paper points', async () => {
      const mcq = item({
        type: 'MULTIPLE_CHOICE',
        criticalThinkingScore: null,
        mcqOption: mcqOption(['x', 'y'], ['y']),
        modelAnswer: null,
      });
      const result = await service.grade(
        mcq,
        { type: 'multiple-choice', selectedOptionId: 'y' },
        { maxPoints: 20 },
      );
      expect(result).toMatchObject({ pointsAwarded: 20, maxPoints: 20, isCorrect: true });
    });

    it('scales short-answer partial credit from the paper points', async () => {
      const shortAnswer = item({
        type: 'SHORT_ANSWER',
        criticalThinkingScore: null,
        mcqOption: mcqOption([], ['TCP', 'UDP']),
        modelAnswer: null,
      });
      const result = await service.grade(
        shortAnswer,
        { type: 'short-answer', answers: ['TCP', 'wrong'] },
        { maxPoints: 50 },
      );
      expect(result).toMatchObject({ pointsAwarded: 25, maxPoints: 50, isCorrect: false });
    });

    it('caps a rubric-graded item at the paper points', async () => {
      ai.gradeWithRubric.mockResolvedValue({
        succeeded: true,
        criteria: fullCriteria,
        feedback: null,
      });
      const result = await service.grade(
        item({
          type: 'DESCRIPTIVE',
          criticalThinkingScore: null,
          mcqOption: null,
          modelAnswer: modelAnswer('Model explanation'),
        }),
        { type: 'description', text: 'An answer with enough words to pass the length check' },
        { maxPoints: 20 },
      );
      expect(result).toMatchObject({ pointsAwarded: 20, maxPoints: 20, isCorrect: true });
    });

    it('splits a multi-part rubric evenly from the override', async () => {
      const part = { criteria: fullCriteria, feedback: null };
      ai.gradeWithRubricParts.mockResolvedValue({ succeeded: true, parts: [part, part] });
      const result = await service.grade(
        item({
          type: 'DESCRIPTIVE',
          criticalThinkingScore: null,
          mcqOption: null,
          modelAnswer: { modelText: ['first model', 'second model'] },
        }),
        {
          type: 'description',
          text:
            'Question 1:\nA full, well-developed answer for the first part\n\n' +
            'Question 2:\nA full, well-developed answer for the second part',
        },
        { maxPoints: 50 },
      );
      expect(result).toMatchObject({ pointsAwarded: 50, maxPoints: 50, isCorrect: true });
      // 50 / 2 = 25 per part, four criteria each.
      const partSum = (prefix: string): number =>
        result.rubric
          .filter((row) => row.criterionId.startsWith(prefix))
          .reduce((n, row) => n + row.pointsAwarded, 0);
      expect([partSum('q1-'), partSum('q2-')]).toEqual([25, 25]);
    });
  });
  describe('multi-part item with a drawn sub-question', () => {
    const modelXml =
      '<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>' +
      '<mxCell id="2" value="User" vertex="1" parent="1"/>' +
      '<mxCell id="3" value="Post" vertex="1" parent="1"/></root></mxGraphModel>';
    const studentXml =
      '<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>' +
      '<mxCell id="2" value="Member" vertex="1" parent="1"/></root></mxGraphModel>';
    const blankXml =
      '<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/></root></mxGraphModel>';
    // Part 1 is drawn (class diagram), part 2 is written.
    const mixed = (): GradableItem =>
      item({
        type: 'DESCRIPTIVE',
        criticalThinkingScore: null,
        mcqOption: null,
        modelAnswer: { modelText: [modelXml, 'Followers see posts in their feed.'] },
        questionText:
          'A social media app.\n\n///SUBQUESTIONS\n///(1:CLASS)\nDraw the UML class diagram.\n///(2)\nExplain the feed.',
      });
    const answer = (drawn: string) => ({
      type: 'description' as const,
      text: `Question 1:\n${drawn}\n\nQuestion 2:\nFollowers see the posts of people they follow.`,
    });
    const fullMarks = (ids: string[]) => ({
      succeeded: true,
      criteria: ids.map((id) => ({ id, matchPercent: 100 })),
      feedback: 'Good.',
    });

    it('grades the drawn part as a diagram (Mermaid text) and the written part as text', async () => {
      ai.gradeWithRubric.mockImplementation(async (request: { itemKind: string }) =>
        request.itemKind === 'Diagram Design'
          ? fullMarks(['elements-actors', 'relationships', 'notation', 'scenario-fit'])
          : fullMarks(['x']),
      );
      ai.gradeWithRubricParts.mockResolvedValue({
        succeeded: true,
        parts: [{ criteria: [], feedback: null }],
      });

      await service.grade(mixed(), answer(studentXml));

      // One call for the diagram, built from Mermaid text — never raw draw.io XML.
      const diagramCall = ai.gradeWithRubric.mock.calls.find(
        ([request]) => (request as { itemKind: string }).itemKind === 'Diagram Design',
      )![0] as { modelAnswer: string; studentAnswer: string; question: string };
      expect(diagramCall.modelAnswer).toContain('Post');
      expect(diagramCall.studentAnswer).toContain('Member');
      expect(diagramCall.studentAnswer).not.toContain('<mxCell');
      expect(diagramCall.question).toContain('Grade sub-question 1 of 2 only');
    });

    it('grades a drawn part against a text model answer when the question has no model diagram yet', async () => {
      ai.gradeWithRubric.mockResolvedValue({ succeeded: true, criteria: [], feedback: null });
      ai.gradeWithRubricParts.mockResolvedValue({ succeeded: true, parts: [] });
      const textModel = item({
        type: 'DESCRIPTIVE',
        criticalThinkingScore: null,
        mcqOption: null,
        modelAnswer: {
          modelText: ['Classes: User and Post, User 1 to many Post.', 'Followers see posts.'],
        },
        questionText:
          'A social media app.\n\n///SUBQUESTIONS\n///(1)\nDraw the UML class diagram.\n///(2)\nExplain the feed.',
      });

      await service.grade(textModel, answer(studentXml));

      const diagramCall = ai.gradeWithRubric.mock.calls.find(
        ([request]) => (request as { itemKind: string }).itemKind === 'Diagram Design',
      )![0] as { modelAnswer: string; studentAnswer: string };
      expect(diagramCall.modelAnswer).toBe('Classes: User and Post, User 1 to many Post.');
      expect(diagramCall.studentAnswer).toContain('Member');
    });

    it('scores a blank drawn part 0 without calling the AI for it', async () => {
      ai.gradeWithRubric.mockResolvedValue({
        succeeded: true,
        criteria: [],
        feedback: null,
      });

      const result = await service.grade(mixed(), answer(blankXml));

      const itemKinds = ai.gradeWithRubric.mock.calls.map(
        ([request]) => (request as { itemKind: string }).itemKind,
      );
      expect(itemKinds).not.toContain('Diagram Design');
      expect(result.methods).toContain('too-short');
      expect(result.feedback).toContain('Question 1:');
    });
  });
});
