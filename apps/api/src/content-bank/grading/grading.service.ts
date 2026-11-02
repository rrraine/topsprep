import { Injectable } from '@nestjs/common';
import {
  DESCRIPTIVE_POINTS,
  DESCRIPTIVE_RUBRIC,
  MCQ_POINTS,
  SHORT_ANSWER_POINTS,
  SHORT_ANSWER_WRITTEN_RUBRIC,
  type ItemGradingResult,
  type LeniencyLevel,
  type PracticeItemAnswer,
  type PracticeItemContext,
  type RubricCriterionScore,
} from '@topsprep/types';
import { AiGatewayService } from '../../ai-gateway/index.js';
import { maxPointsFor, type GradableContent } from './item-content.util.js';
import {
  fromStaticRubric,
  scoreRubric,
  sumRubricPoints,
  type ScorableCriterion,
} from './rubric-score.util.js';
import { gradeIdentification } from './short-answer.grader.js';

/** What the grader needs from a question — answer keys included, so this never leaves the server
 *  (the student-facing view is `StudentPracticeItem`). */
export interface GradableItem {
  question: string;
  /** The item's shared context block — folded into `question` by `questionWithContext` before it
   *  reaches the AI, rather than passed through as its own `RubricGradingRequest` field (that
   *  would collide with that interface's own, differently-scoped grader-only `context`). */
  context: PracticeItemContext | null;
  content: GradableContent;
}

/** Markdown context folds straight into the question text; an image context has nowhere to go in
 *  a text prompt yet, so it's dropped here, not rendered. */
function questionWithContext(item: Pick<GradableItem, 'question' | 'context'>): string {
  const markdown = item.context?.type === 'text' ? item.context.markdown : null;
  return markdown ? `${markdown}\n\n${item.question}` : item.question;
}

interface RubricPass {
  itemKind: string;
  question: string;
  modelAnswer: string | null;
  studentAnswer: string;
  criteria: ScorableCriterion[];
  leniency: LeniencyLevel;
  context?: string;
}

// Written has no per-item leniency pick (unlike Description) — fixed here instead.
const WRITTEN_LENIENCY: LeniencyLevel = 'standard';

function emptyResult(maxPoints: number): ItemGradingResult {
  return {
    status: 'graded',
    pointsAwarded: 0,
    maxPoints,
    isCorrect: false,
    methods: [],
    rubric: [],
    matchedAnswers: [],
    feedback: null,
  };
}

function ungraded(base: ItemGradingResult): ItemGradingResult {
  return { ...base, status: 'ungraded', pointsAwarded: null, isCorrect: null };
}

/**
 * @description Server-side grading for every item type, per the TOPCIT Question Types spec:
 * - **MCQ** — exact option match, 5 or 0.
 * - **Short Answer / Identification** — normalize → exact/alias → fuzzy, `10 / required × hits`.
 * - **Short Answer / Written** — AI rubric (static `SHORT_ANSWER_WRITTEN_RUBRIC`, 10 pts, fixed
 *   'standard' leniency) against the stored model answer — same mechanism as Description, a
 *   smaller rubric.
 * - **Description** — AI rubric (static `DESCRIPTIVE_RUBRIC`, 30 pts) against the stored model
 *   answer.
 * - **Critical Thinking** — same leniency-band grading as Description, against the item's own
 *   admin-adjustable `criticalThinkingScore`.
 *
 * The AI only ever returns per-criterion match percentages or concept ids — points are always
 * computed here (`rubric-score.util.ts`), so scoring is reproducible from the stored detail. When an
 * AI-only step fails, the result is `status: 'ungraded'` rather than a guessed score.
 */
@Injectable()
export class GradingService {
  constructor(private readonly aiGateway: AiGatewayService) {}

  async grade(item: GradableItem, answer: PracticeItemAnswer): Promise<ItemGradingResult> {
    const { content } = item;
    const maxPoints = maxPointsFor(content);
    const base = emptyResult(maxPoints);

    if (content.type === 'multiple-choice' && answer.type === 'multiple-choice') {
      const isCorrect = answer.selectedOptionId === content.data.answer;
      return {
        ...base,
        pointsAwarded: isCorrect ? MCQ_POINTS : 0,
        isCorrect,
        methods: ['exact-match'],
      };
    }

    if (content.type === 'short-answer' && answer.type === 'short-answer') {
      if (content.data.subtype === 'IDENTIFICATION') {
        const grade = gradeIdentification(content.data, answer.answers);
        return { ...base, ...grade };
      }
      return this.withRubric(base, {
        itemKind: 'Short Answer',
        question: questionWithContext(item),
        modelAnswer: content.data.modelAnswerText,
        studentAnswer: answer.answers[0] ?? '',
        criteria: fromStaticRubric(SHORT_ANSWER_WRITTEN_RUBRIC, SHORT_ANSWER_POINTS),
        // Hardcoded, not author-configurable — Written has no per-item leniency pick, unlike
        // Description's `leniencyLevel`.
        leniency: WRITTEN_LENIENCY,
      });
    }

    if (content.type === 'description' && answer.type === 'description') {
      return this.withRubric(base, {
        itemKind: 'Description',
        question: questionWithContext(item),
        modelAnswer: content.data.modelAnswerText,
        studentAnswer: answer.text,
        criteria: fromStaticRubric(DESCRIPTIVE_RUBRIC, DESCRIPTIVE_POINTS),
        leniency: content.data.leniencyLevel,
      });
    }

    if (content.type === 'critical-thinking' && answer.type === 'critical-thinking') {
      // Same leniency-band grading as Description (rubric deferred — see
      // `QuestionType.CRITICAL_THINKING` in schema.prisma), against the item's own
      // admin-adjustable `criticalThinkingScore`.
      return this.withRubric(base, {
        itemKind: 'Critical Thinking',
        question: questionWithContext(item),
        modelAnswer: content.data.modelAnswerText,
        studentAnswer: answer.text,
        criteria: fromStaticRubric(DESCRIPTIVE_RUBRIC, content.score),
        leniency: content.data.leniencyLevel,
      });
    }

    // `parsePracticeItemAnswer` guarantees answer/item agreement before grading — reaching here
    // means a caller skipped it.
    throw new Error('Answer does not match the item type');
  }

  private async withRubric(base: ItemGradingResult, pass: RubricPass): Promise<ItemGradingResult> {
    const rubricResult = await this.runRubric(pass);
    if (!rubricResult) return ungraded({ ...base, methods: ['ai-rubric'] });

    const pointsAwarded = Math.min(base.maxPoints, sumRubricPoints(rubricResult.scores));
    return {
      ...base,
      pointsAwarded,
      isCorrect: pointsAwarded >= base.maxPoints,
      methods: ['ai-rubric'],
      rubric: rubricResult.scores,
      feedback: rubricResult.feedback,
    };
  }

  private async runRubric(
    pass: RubricPass,
  ): Promise<{ scores: RubricCriterionScore[]; feedback: string | null } | null> {
    const ai = await this.aiGateway.gradeWithRubric({
      itemKind: pass.itemKind,
      question: pass.question,
      modelAnswer: pass.modelAnswer,
      studentAnswer: pass.studentAnswer,
      leniency: pass.leniency,
      criteria: pass.criteria.map(({ id, label, levels }) => ({ id, label, levels })),
      context: pass.context,
    });
    if (!ai.succeeded) return null;

    const matches = new Map(
      ai.criteria.map((row) => [row.id, { matchPercent: row.matchPercent, comment: row.comment }]),
    );
    return { scores: scoreRubric(pass.criteria, pass.leniency, matches), feedback: ai.feedback };
  }
}
