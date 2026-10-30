import { Injectable } from '@nestjs/common';
import {
  CODING_TEST_CASE_WEIGHT_PERCENT,
  DESCRIPTION_POINTS,
  DESCRIPTION_RUBRIC,
  DIAGRAMMING_RUBRIC,
  MCQ_POINTS,
  PROGRAMMING_RUBRIC,
  SHORT_ANSWER_POINTS,
  SHORT_ANSWER_WRITTEN_RUBRIC,
  type CodingContentData,
  type ItemGradingResult,
  type LeniencyLevel,
  type PracticeItemAnswer,
  type PracticeItemContext,
  type ReferenceDiagram,
  type RubricCriterionScore,
} from '@topsprep/types';
import { AiGatewayService } from '../../ai-gateway/index.js';
import { ExecutionService } from '../../execution/index.js';
import { diagramToMermaid, parseDrawioXml } from './drawio.util.js';
import { maxPointsFor, type GradableContent } from './item-content.util.js';
import {
  fromItemRubric,
  fromStaticRubric,
  scoreRubric,
  sumRubricPoints,
  type ScorableCriterion,
} from './rubric-score.util.js';
import { gradeIdentification } from './short-answer.grader.js';
import { roundPoints } from './text-match.util.js';

/** What the grader needs from a practice item — answer keys included, so this never leaves the
 *  server (the student-facing view is `StudentPracticeItem`). */
export interface GradableItem {
  question: string;
  explanation: string;
  /** The item's shared context block (renamed from the old per-type `scenario` field) — folded
   *  into `question` by `questionWithContext` before it reaches the AI, rather than passed
   *  through as its own `RubricGradingRequest` field (that would collide with that interface's
   *  own, differently-scoped grader-only `context`). */
  context: PracticeItemContext | null;
  content: GradableContent;
}

/** Markdown context folds straight into the question text (same pattern Short Answer's authoring
 *  already relied on — "scenario text is already folded into question at authoring time"); an
 *  image context has nowhere to go in a text prompt yet, so it's dropped here, not rendered. */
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

const DEFAULT_CODING_LENIENCY: LeniencyLevel = 'standard';
// Written has no per-item leniency pick (unlike Description) — fixed here instead.
const WRITTEN_LENIENCY: LeniencyLevel = 'standard';
// Same for UML/Diagram — its rubric is the static DIAGRAMMING_RUBRIC, graded at standard.
const DIAGRAM_LENIENCY: LeniencyLevel = 'standard';

/**
 * @description The UML/Diagram model answer the AI compares against: the item's `explanation`
 * followed by its reference diagram as Mermaid text. draw.io XML goes through the same
 * `diagramToMermaid` condensing the student's submission does, so both sides read alike.
 */
function diagramModelAnswer(explanation: string, diagram: ReferenceDiagram): string {
  const mermaid =
    diagram.format === 'mermaid'
      ? diagram.content.trim()
      : diagramToMermaid(parseDrawioXml(diagram.content));
  return `${explanation}\n\nReference diagram (Mermaid):\n${mermaid}`;
}

function emptyResult(maxPoints: number): ItemGradingResult {
  return {
    status: 'graded',
    pointsAwarded: 0,
    maxPoints,
    isCorrect: false,
    methods: [],
    rubric: [],
    matchedAnswers: [],
    testCases: null,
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
 *   'standard' leniency) against `explanation` — same mechanism as Description, smaller rubric.
 * - **Description** — AI rubric (static `DESCRIPTION_RUBRIC`, 30 pts) against `explanation`.
 * - **Case Analysis** — AI rubric (the item's own rubric) against its `modelAnswer`.
 * - **UML/Diagram** — draw.io XML condensed to Mermaid text, then AI rubric (static
 *   `DIAGRAMMING_RUBRIC`, admin-set 40–100) against `explanation` + the reference diagram.
 * - **Coding** — Judge0 test cases (40%) + AI `PROGRAMMING_RUBRIC` (60%).
 *
 * The AI only ever returns per-criterion match percentages or concept ids — points are always
 * computed here (`rubric-score.util.ts`), so scoring is reproducible from the stored detail. When an
 * AI-only step fails, the result is `status: 'ungraded'` rather than a guessed score.
 */
@Injectable()
export class GradingService {
  constructor(
    private readonly aiGateway: AiGatewayService,
    private readonly execution: ExecutionService,
  ) {}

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
        modelAnswer: item.explanation,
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
        modelAnswer: item.explanation,
        studentAnswer: answer.text,
        criteria: fromStaticRubric(DESCRIPTION_RUBRIC, DESCRIPTION_POINTS),
        leniency: content.data.leniencyLevel,
      });
    }

    if (content.type === 'critical-thinking' && answer.type === 'critical-thinking') {
      // Same leniency-band grading as Description (rubric deferred — see `ItemType.CRITICAL_THINKING`
      // in schema.prisma), against the item's own admin-adjustable `totalScore`.
      return this.withRubric(base, {
        itemKind: 'Critical Thinking',
        question: questionWithContext(item),
        modelAnswer: item.explanation,
        studentAnswer: answer.text,
        criteria: fromStaticRubric(DESCRIPTION_RUBRIC, content.data.totalScore),
        leniency: content.data.leniencyLevel,
      });
    }

    if (content.type === 'performance' && answer.type === 'performance') {
      const data = content.data;
      if (data.subtype === 'CODING' && answer.subtype === 'CODING') {
        return this.gradeCoding(item, data, answer, base);
      }
      if (data.subtype === 'CASE_ANALYSIS' && answer.subtype === 'CASE_ANALYSIS') {
        return this.withRubric(base, {
          itemKind: 'Case Analysis',
          question: questionWithContext(item),
          modelAnswer: data.modelAnswer,
          studentAnswer: answer.text,
          criteria: fromItemRubric(data.rubric),
          leniency: data.rubric.gradingLevel,
        });
      }
      if (data.subtype === 'UML_DIAGRAM' && answer.subtype === 'UML_DIAGRAM') {
        const graph = parseDrawioXml(answer.diagramXml);
        if (graph.nodes.length === 0) {
          // Nothing to assess — every rubric row is "no diagram" (Incorrect). No AI call needed.
          return {
            ...base,
            methods: ['ai-rubric'],
            feedback: "We couldn't find any shapes in the submitted diagram.",
          };
        }
        return this.withRubric(base, {
          itemKind: 'UML/Diagram',
          question: questionWithContext(item),
          modelAnswer: diagramModelAnswer(item.explanation, data.referenceDiagram),
          studentAnswer: diagramToMermaid(graph),
          criteria: fromStaticRubric(DIAGRAMMING_RUBRIC, data.totalScore),
          leniency: DIAGRAM_LENIENCY,
          context:
            "The student's draw.io diagram has been converted to Mermaid text; %% comments carry " +
            'each shape and arrowhead style, which indicate UML notation. The model answer ends ' +
            'with a reference diagram in Mermaid — a valid answer may differ from it in layout ' +
            'and naming as long as it meets the rubric.',
        });
      }
    }

    // `parsePracticeItemAnswer` guarantees answer/item agreement before grading — reaching here
    // means a caller skipped it.
    throw new Error('Answer does not match the item type');
  }

  private async gradeCoding(
    item: GradableItem,
    data: CodingContentData,
    answer: Extract<PracticeItemAnswer, { subtype: 'CODING' }>,
    base: ItemGradingResult,
  ): Promise<ItemGradingResult> {
    const run = await this.execution.run({
      language: answer.language,
      sourceCode: answer.sourceCode,
      testCases: data.testCases,
    });
    const testCases = {
      verdict: run.verdict,
      passedCount: run.passedCount,
      totalCount: run.totalCount,
    };
    const withTests: ItemGradingResult = { ...base, methods: ['test-cases'], testCases };

    // Judge0 is still working past its wait budget — the score isn't knowable yet. The student
    // resubmits; nothing is guessed.
    if (run.verdict === 'queued') return ungraded(withTests);

    const testPoints =
      run.totalCount > 0
        ? (data.totalScore * CODING_TEST_CASE_WEIGHT_PERCENT * run.passedCount) /
          (100 * run.totalCount)
        : 0;

    const rubricResult = await this.runRubric({
      itemKind: 'Coding',
      question: questionWithContext(item),
      modelAnswer: null,
      studentAnswer: `Language: ${answer.language}\n\n${answer.sourceCode}`,
      criteria: fromStaticRubric(PROGRAMMING_RUBRIC, data.totalScore),
      leniency: data.leniencyLevel ?? DEFAULT_CODING_LENIENCY,
      context:
        `Judge0 result: ${run.verdict}, ${run.passedCount} of ${run.totalCount} test cases passed` +
        (run.compileOutput ? `. Compiler output: ${run.compileOutput.slice(0, 500)}` : '') +
        (item.explanation ? `. Author notes: ${item.explanation}` : ''),
    });
    if (!rubricResult) return ungraded(withTests);

    const pointsAwarded = Math.min(
      base.maxPoints,
      roundPoints(testPoints + sumRubricPoints(rubricResult.scores)),
    );
    return {
      ...withTests,
      pointsAwarded,
      isCorrect: pointsAwarded >= base.maxPoints,
      methods: ['test-cases', 'ai-rubric'],
      rubric: rubricResult.scores,
      feedback: rubricResult.feedback,
    };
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
