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

    it('grades each subquestion with its own AI call once every part clears the floor', async () => {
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
        descriptive(['first model answer', 'second model answer']),
        {
          type: 'description',
          text:
            'Question 1:\nA full, well-developed answer for the first part\n\n' +
            'Question 2:\nA full, well-developed answer for the second part',
        },
      );

      // N subquestions → N independent AI calls, each against only its own part.
      expect(ai.gradeWithRubric).toHaveBeenCalledTimes(2);
      expect(ai.gradeWithRubric.mock.calls[0]![0]).toMatchObject({
        modelAnswer: 'first model answer',
        studentAnswer: 'A full, well-developed answer for the first part',
      });
      expect(ai.gradeWithRubric.mock.calls[1]![0]).toMatchObject({
        modelAnswer: 'second model answer',
        studentAnswer: 'A full, well-developed answer for the second part',
      });
      // Each call's rubric is worth half of the item's total (30 / 2 = 15 each) so the combined
      // score still caps at the item's full 30, not double-counted.
      expect(result).toMatchObject({ pointsAwarded: 30, maxPoints: 30, methods: ['ai-rubric'] });
      expect(result.rubric).toHaveLength(8);
    });

    it('leaves the whole multi-part answer ungraded when just one subquestion call fails', async () => {
      ai.gradeWithRubric
        .mockResolvedValueOnce({
          succeeded: true,
          criteria: [
            { id: 'conceptual-accuracy', matchPercent: 100 },
            { id: 'completeness', matchPercent: 100 },
            { id: 'application-justification', matchPercent: 100 },
            { id: 'clarity-organization', matchPercent: 100 },
          ],
          feedback: null,
        })
        .mockResolvedValueOnce({ succeeded: false, criteria: [], feedback: null });

      const result = await service.grade(
        descriptive(['first model answer', 'second model answer']),
        {
          type: 'description',
          text:
            'Question 1:\nA full, well-developed answer for the first part\n\n' +
            'Question 2:\nA full, well-developed answer for the second part',
        },
      );

      expect(ai.gradeWithRubric).toHaveBeenCalledTimes(2);
      expect(result).toMatchObject({ status: 'ungraded', pointsAwarded: null, isCorrect: null });
    });
  });
});
