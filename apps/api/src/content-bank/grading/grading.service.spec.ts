import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { AiGatewayService } from '../../ai-gateway/index.js';
import { ExecutionService } from '../../execution/index.js';
import { GradingService, type GradableItem } from './grading.service.js';
import { readGradableContent } from './item-content.util.js';

const item = (
  type: string,
  contentData: unknown,
  explanation = 'Model explanation',
): GradableItem => ({
  question: 'Q?',
  explanation,
  content: readGradableContent(type as never, contentData),
});

const rubric = {
  gradingLevel: 'standard',
  maxPoints: 40,
  criteria: [
    {
      id: 'notation',
      label: 'Notation',
      points: 10,
      excellent: 'e',
      satisfactory: 's',
      unsatisfactory: 'u',
      poor: 'p',
      incorrect: 'i',
    },
    {
      id: 'elements',
      label: 'Elements',
      points: 30,
      excellent: 'e',
      satisfactory: 's',
      unsatisfactory: 'u',
      poor: 'p',
      incorrect: 'i',
    },
  ],
};

const written = {
  subtype: 'WRITTEN',
  referenceAnswer: 'A stack is LIFO and a queue is FIFO.',
  requiredCount: 2,
  aliasMap: {},
  neutral: [],
  concepts: [
    { id: 1, label: 'Stack is LIFO', type: 'pair', terms: ['stack', 'lifo'] },
    { id: 2, label: 'Queue is FIFO', type: 'pair', terms: ['queue', 'fifo'] },
  ],
  reasons: [],
  misconceptions: [],
};

describe('GradingService', () => {
  let service: GradingService;
  let ai: {
    gradeWithRubric: ReturnType<typeof vi.fn>;
    checkWrittenConcepts: ReturnType<typeof vi.fn>;
  };
  let execution: { run: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    ai = { gradeWithRubric: vi.fn(), checkWrittenConcepts: vi.fn() };
    execution = { run: vi.fn() };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GradingService,
        { provide: AiGatewayService, useValue: ai },
        { provide: ExecutionService, useValue: execution },
      ],
    }).compile();
    service = module.get(GradingService);
  });

  it('grades MCQ all-or-nothing for 5 points without the AI', async () => {
    const mcq = item('MCQ', {
      options: [
        { id: 'A', text: 'x' },
        { id: 'B', text: 'y' },
      ],
      answer: 'B',
    });

    const right = await service.grade(mcq, { type: 'multiple-choice', selectedOptionId: 'B' });
    const wrong = await service.grade(mcq, { type: 'multiple-choice', selectedOptionId: 'A' });

    expect(right).toMatchObject({
      status: 'graded',
      pointsAwarded: 5,
      maxPoints: 5,
      isCorrect: true,
    });
    expect(wrong).toMatchObject({ pointsAwarded: 0, isCorrect: false });
    expect(ai.gradeWithRubric).not.toHaveBeenCalled();
  });

  describe('Written short answer', () => {
    it('gives full credit from the free checker alone when it is obviously right', async () => {
      const result = await service.grade(item('SHORT_ANSWER', written), {
        type: 'short-answer',
        answers: ['A stack is LIFO. A queue is FIFO.'],
      });

      expect(result).toMatchObject({
        pointsAwarded: 10,
        isCorrect: true,
        methods: ['concept-match'],
      });
      expect(ai.checkWrittenConcepts).not.toHaveBeenCalled();
    });

    it('falls back to the AI and merges its concepts with the free checker’s', async () => {
      ai.checkWrittenConcepts.mockResolvedValue({
        succeeded: true,
        presentConceptIds: [2],
        feedback: 'Good contrast.',
      });

      const result = await service.grade(item('SHORT_ANSWER', written), {
        type: 'short-answer',
        answers: ['A stack is LIFO; the other one serves whoever arrived earliest.'],
      });

      expect(result).toMatchObject({
        pointsAwarded: 10,
        isCorrect: true,
        methods: ['concept-match', 'ai-concept-check'],
        matchedAnswers: ['Stack is LIFO', 'Queue is FIFO'],
        feedback: 'Good contrast.',
      });
    });

    it("keeps the free checker's partial score when the AI is unavailable", async () => {
      ai.checkWrittenConcepts.mockResolvedValue({
        succeeded: false,
        presentConceptIds: [],
        feedback: null,
      });

      const result = await service.grade(item('SHORT_ANSWER', written), {
        type: 'short-answer',
        answers: ['A stack is LIFO.'],
      });

      expect(result).toMatchObject({ status: 'graded', pointsAwarded: 5, isCorrect: false });
    });
  });

  it('scores Description through the static rubric at the item’s leniency', async () => {
    ai.gradeWithRubric.mockResolvedValue({
      succeeded: true,
      criteria: [
        { id: 'conceptual-accuracy', matchPercent: 95, comment: null },
        { id: 'completeness', matchPercent: 95, comment: null },
        { id: 'application-justification', matchPercent: 95, comment: null },
        { id: 'clarity-organization', matchPercent: 95, comment: null },
      ],
      feedback: 'Well argued.',
    });

    const lenient = await service.grade(
      item('DESCRIPTION', { scenario: null, leniencyLevel: 'lenient' }),
      { type: 'description', text: 'An answer' },
    );

    expect(ai.gradeWithRubric).toHaveBeenCalledWith(
      expect.objectContaining({ modelAnswer: 'Model explanation', leniency: 'lenient' }),
    );
    // 95% is Excellent when lenient → full 30.
    expect(lenient).toMatchObject({ pointsAwarded: 30, maxPoints: 30, isCorrect: true });
  });

  it('leaves an AI-only grade ungraded (never guessed) when the AI fails', async () => {
    ai.gradeWithRubric.mockResolvedValue({ succeeded: false, criteria: [], feedback: null });

    const result = await service.grade(
      item('PERFORMANCE', { subtype: 'CASE_ANALYSIS', scenario: 's', modelAnswer: 'm', rubric }),
      { type: 'performance', subtype: 'CASE_ANALYSIS', text: 'Analysis' },
    );

    expect(result).toMatchObject({
      status: 'ungraded',
      pointsAwarded: null,
      isCorrect: null,
      maxPoints: 40,
    });
  });

  it('converts a UML diagram to Mermaid before rubric grading', async () => {
    ai.gradeWithRubric.mockResolvedValue({
      succeeded: true,
      criteria: [
        { id: 'notation', matchPercent: 100, comment: null },
        { id: 'elements', matchPercent: 70, comment: null },
      ],
      feedback: null,
    });

    const result = await service.grade(
      item('PERFORMANCE', { subtype: 'UML_DIAGRAM', scenario: null, modelAnswer: 'm', rubric }),
      {
        type: 'performance',
        subtype: 'UML_DIAGRAM',
        diagramXml:
          '<mxGraphModel><root><mxCell id="a" value="Book" vertex="1"/></root></mxGraphModel>',
      },
    );

    const request = ai.gradeWithRubric.mock.calls[0]?.[0] as { studentAnswer: string };
    expect(request.studentAnswer).toContain('n1["Book"]');
    // 10 × 1.0 + 30 × 0.70 (70% → unsatisfactory at standard)
    expect(result.pointsAwarded).toBe(31);
  });

  it('scores an empty diagram 0 without calling the AI', async () => {
    const result = await service.grade(
      item('PERFORMANCE', { subtype: 'UML_DIAGRAM', scenario: null, modelAnswer: 'm', rubric }),
      { type: 'performance', subtype: 'UML_DIAGRAM', diagramXml: '<mxfile></mxfile>' },
    );

    expect(result).toMatchObject({ status: 'graded', pointsAwarded: 0 });
    expect(ai.gradeWithRubric).not.toHaveBeenCalled();
  });

  describe('Coding', () => {
    const testCases = Array.from({ length: 25 }, () => ({ stdin: '', expectedOutput: '' }));
    const coding = item('PERFORMANCE', {
      subtype: 'CODING',
      scenario: null,
      testCases,
      totalScore: 100,
    });
    const answer = {
      type: 'performance',
      subtype: 'CODING',
      language: 'python',
      sourceCode: 'print(1)',
    } as const;

    it('adds the test-case share (40%) to the AI rubric share (60%)', async () => {
      execution.run.mockResolvedValue({
        verdict: 'failed',
        passedCount: 20,
        totalCount: 25,
        compileOutput: null,
        testCaseResults: [],
      });
      ai.gradeWithRubric.mockResolvedValue({
        succeeded: true,
        criteria: [
          { id: 'algorithm-efficiency', matchPercent: 100, comment: null },
          { id: 'edge-cases', matchPercent: 100, comment: null },
          { id: 'specification-compliance', matchPercent: 100, comment: null },
          { id: 'code-quality', matchPercent: 100, comment: null },
        ],
        feedback: null,
      });

      const result = await service.grade(coding, answer);

      // 100 × 40% × 20/25 = 32, plus the full 60-point rubric share.
      expect(result).toMatchObject({
        pointsAwarded: 92,
        methods: ['test-cases', 'ai-rubric'],
        testCases: { verdict: 'failed', passedCount: 20, totalCount: 25 },
      });
    });

    it('stays ungraded while Judge0 is still queued', async () => {
      execution.run.mockResolvedValue({
        verdict: 'queued',
        passedCount: 0,
        totalCount: 25,
        compileOutput: null,
        testCaseResults: [],
      });

      const result = await service.grade(coding, answer);

      expect(result.status).toBe('ungraded');
      expect(ai.gradeWithRubric).not.toHaveBeenCalled();
    });
  });
});
