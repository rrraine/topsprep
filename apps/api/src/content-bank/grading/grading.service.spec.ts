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

const written = { subtype: 'WRITTEN' };

const mermaidReference = {
  format: 'mermaid',
  fileName: 'library.mmd',
  content: 'flowchart LR\n  Book --> Loan\n',
};

const uml = (referenceDiagram: unknown): unknown => ({
  subtype: 'UML_DIAGRAM',
  scenario: null,
  referenceDiagram,
  totalScore: 60,
});

describe('GradingService', () => {
  let service: GradingService;
  let ai: {
    gradeWithRubric: ReturnType<typeof vi.fn>;
  };
  let execution: { run: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    ai = { gradeWithRubric: vi.fn() };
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
    it('scores through the single-criterion rubric against the item explanation, capped at 10', async () => {
      ai.gradeWithRubric.mockResolvedValue({
        succeeded: true,
        criteria: [{ id: 'correctness', matchPercent: 100, comment: null }],
        feedback: 'Good contrast.',
      });

      const result = await service.grade(
        item('SHORT_ANSWER', written, 'A stack is LIFO and a queue is FIFO.'),
        {
          type: 'short-answer',
          answers: ['A stack is LIFO; the other serves first-arrived first.'],
        },
      );

      expect(ai.gradeWithRubric).toHaveBeenCalledWith(
        expect.objectContaining({
          modelAnswer: 'A stack is LIFO and a queue is FIFO.',
          leniency: 'standard',
        }),
      );
      expect(result).toMatchObject({
        pointsAwarded: 10,
        maxPoints: 10,
        isCorrect: true,
        methods: ['ai-rubric'],
        feedback: 'Good contrast.',
      });
    });

    it('leaves it ungraded (never guessed) when the AI fails', async () => {
      ai.gradeWithRubric.mockResolvedValue({ succeeded: false, criteria: [], feedback: null });

      const result = await service.grade(item('SHORT_ANSWER', written), {
        type: 'short-answer',
        answers: ['A stack is LIFO.'],
      });

      expect(result).toMatchObject({ status: 'ungraded', pointsAwarded: null, isCorrect: null });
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

  it('converts a UML diagram to Mermaid and grades it against DIAGRAMMING_RUBRIC', async () => {
    ai.gradeWithRubric.mockResolvedValue({
      succeeded: true,
      criteria: [
        { id: 'notation-syntax', matchPercent: 100, comment: null },
        { id: 'elements', matchPercent: 70, comment: null },
        { id: 'relationships-constraints', matchPercent: 100, comment: null },
        { id: 'requirement-coverage', matchPercent: 100, comment: null },
        { id: 'layout-readability', matchPercent: 100, comment: null },
      ],
      feedback: null,
    });

    const result = await service.grade(
      item('PERFORMANCE', uml(mermaidReference), 'Book has many Loans'),
      {
        type: 'performance',
        subtype: 'UML_DIAGRAM',
        diagramXml:
          '<mxGraphModel><root><mxCell id="a" value="Book" vertex="1"/></root></mxGraphModel>',
      },
    );

    const request = ai.gradeWithRubric.mock.calls[0]?.[0] as {
      studentAnswer: string;
      modelAnswer: string;
      leniency: string;
    };
    expect(request.studentAnswer).toContain('n1["Book"]');
    expect(request.modelAnswer).toBe(
      'Book has many Loans\n\nReference diagram (Mermaid):\nflowchart LR\n  Book --> Loan',
    );
    expect(request.leniency).toBe('standard');
    // DIAGRAMMING weights 20/30/30/15/5 of a 60-point item (TOPCIT Rubric.md weight table).
    expect(result.rubric.map(({ criterionId, maxPoints }) => [criterionId, maxPoints])).toEqual([
      ['notation-syntax', 12],
      ['elements', 18],
      ['relationships-constraints', 18],
      ['requirement-coverage', 9],
      ['layout-readability', 3],
    ]);
    // 12 + 18 × 0.70 (70% → unsatisfactory at standard) + 18 + 9 + 3
    expect(result).toMatchObject({ pointsAwarded: 54.6, maxPoints: 60 });
  });

  it('condenses a draw.io reference diagram to Mermaid for the model answer', async () => {
    ai.gradeWithRubric.mockResolvedValue({ succeeded: false, criteria: [], feedback: null });

    await service.grade(
      item(
        'PERFORMANCE',
        uml({
          format: 'drawio',
          fileName: 'library.xml',
          content:
            '<mxGraphModel><root><mxCell id="a" value="Member" vertex="1"/></root></mxGraphModel>',
        }),
      ),
      {
        type: 'performance',
        subtype: 'UML_DIAGRAM',
        diagramXml:
          '<mxGraphModel><root><mxCell id="a" value="Book" vertex="1"/></root></mxGraphModel>',
      },
    );

    const request = ai.gradeWithRubric.mock.calls[0]?.[0] as { modelAnswer: string };
    expect(request.modelAnswer).toContain('n1["Member"]');
  });

  it('scores an empty diagram 0 without calling the AI', async () => {
    const result = await service.grade(item('PERFORMANCE', uml(mermaidReference)), {
      type: 'performance',
      subtype: 'UML_DIAGRAM',
      diagramXml: '<mxfile></mxfile>',
    });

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
