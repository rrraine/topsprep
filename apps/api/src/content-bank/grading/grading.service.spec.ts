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
        { id: 'conceptual-accuracy', matchPercent: 100, comment: null },
        { id: 'completeness', matchPercent: 100, comment: null },
        { id: 'application-justification', matchPercent: 100, comment: null },
        { id: 'clarity-organization', matchPercent: 100, comment: null },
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
      { type: 'description', text: 'An answer' },
    );

    expect(ai.gradeWithRubric).toHaveBeenCalledWith(
      expect.objectContaining({ modelAnswer: 'Model explanation' }),
    );
    expect(ai.gradeWithRubric.mock.calls[0]![0]).not.toHaveProperty('leniency');
    expect(result).toMatchObject({ pointsAwarded: 30, maxPoints: 30, isCorrect: true });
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
        modelAnswer: modelAnswer('Model explanation'),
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
        modelAnswer: modelAnswer('m'),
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
