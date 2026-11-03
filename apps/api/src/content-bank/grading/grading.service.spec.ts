import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { AiGatewayService } from '../../ai-gateway/index.js';
import { GradingService, type GradableItem } from './grading.service.js';
import { readGradableContent, type QuestionContentRow } from './item-content.util.js';

const mcqOption = (
  options: Array<{ id: string; text: string }>,
  correctAnswer: string,
): QuestionContentRow['mcqOption'] => ({ options, correctAnswer });

const modelAnswer = (modelText: unknown): QuestionContentRow['modelAnswer'] => ({ modelText });

const item = (row: QuestionContentRow): GradableItem => ({
  question: 'Q?',
  context: null,
  content: readGradableContent(row),
});

const written = { subtype: 'WRITTEN', modelAnswerText: 'A stack is LIFO and a queue is FIFO.' };

describe('GradingService', () => {
  let service: GradingService;
  let ai: {
    gradeWithRubric: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    ai = { gradeWithRubric: vi.fn() };
    const module: TestingModule = await Test.createTestingModule({
      providers: [GradingService, { provide: AiGatewayService, useValue: ai }],
    }).compile();
    service = module.get(GradingService);
  });

  it('grades MCQ all-or-nothing for 5 points without the AI', async () => {
    const mcq = item({
      type: 'MULTIPLE_CHOICE',
      criticalThinkingScore: null,
      mcqOption: mcqOption(
        [
          { id: 'A', text: 'x' },
          { id: 'B', text: 'y' },
        ],
        'B',
      ),
      modelAnswer: null,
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
    it('scores through the single-criterion rubric against the stored model answer, capped at 10', async () => {
      ai.gradeWithRubric.mockResolvedValue({
        succeeded: true,
        criteria: [{ id: 'correctness', matchPercent: 100, comment: null }],
        feedback: 'Good contrast.',
      });

      const result = await service.grade(
        item({
          type: 'SHORT_ANSWER',
          criticalThinkingScore: null,
          mcqOption: null,
          modelAnswer: modelAnswer(written),
        }),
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

      const result = await service.grade(
        item({
          type: 'SHORT_ANSWER',
          criticalThinkingScore: null,
          mcqOption: null,
          modelAnswer: modelAnswer(written),
        }),
        { type: 'short-answer', answers: ['A stack is LIFO.'] },
      );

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
      item({
        type: 'DESCRIPTIVE',
        criticalThinkingScore: null,
        mcqOption: null,
        modelAnswer: modelAnswer({
          leniencyLevel: 'lenient',
          modelAnswerText: 'Model explanation',
        }),
      }),
      { type: 'description', text: 'An answer' },
    );

    expect(ai.gradeWithRubric).toHaveBeenCalledWith(
      expect.objectContaining({ modelAnswer: 'Model explanation', leniency: 'lenient' }),
    );
    // 95% is Excellent when lenient → full 30.
    expect(lenient).toMatchObject({ pointsAwarded: 30, maxPoints: 30, isCorrect: true });
  });

  it('scores Critical Thinking through the Description rubric against its own admin-set score', async () => {
    ai.gradeWithRubric.mockResolvedValue({
      succeeded: true,
      criteria: [
        { id: 'conceptual-accuracy', matchPercent: 100, comment: null },
        { id: 'completeness', matchPercent: 100, comment: null },
        { id: 'application-justification', matchPercent: 100, comment: null },
        { id: 'clarity-organization', matchPercent: 100, comment: null },
      ],
      feedback: null,
    });

    const result = await service.grade(
      item({
        type: 'CRITICAL_THINKING',
        criticalThinkingScore: 80,
        mcqOption: null,
        modelAnswer: modelAnswer({
          leniencyLevel: 'standard',
          modelAnswerText: 'Model explanation',
        }),
      }),
      { type: 'critical-thinking', text: 'An answer' },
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
        modelAnswer: modelAnswer({ leniencyLevel: 'standard', modelAnswerText: 'm' }),
      }),
      { type: 'description', text: 'Analysis' },
    );

    expect(result).toMatchObject({
      status: 'ungraded',
      pointsAwarded: null,
      isCorrect: null,
      maxPoints: 30,
    });
  });
});
