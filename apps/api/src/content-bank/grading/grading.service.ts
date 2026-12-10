import { Injectable } from '@nestjs/common';
import {
  CODE_RUBRIC,
  decodeSubAnswers,
  DIAGRAM_RUBRIC,
  DESCRIPTIVE_RUBRIC,
  validateFreeTextResponse,
  type GradingMethod,
  type ItemGradingResult,
  type PracticalKindValue,
  type PracticeItemAnswer,
  type PracticeItemContext,
  type RubricCriterionScore,
  type StaticRubricCriterion,
} from '@topsprep/types';
import { AiGatewayService } from '../../ai-gateway/index.js';
import { diagramToMermaid, parseDrawioXml } from './drawio.util.js';
import {
  isCodeNonBlank,
  isDiagramNonBlank,
  maxPointsFor,
  type GradableContent,
} from './item-content.util.js';
import {
  fromStaticRubric,
  scoreRubric,
  sumRubricPoints,
  type ScorableCriterion,
} from './rubric-score.util.js';
import { gradeShortAnswer } from './short-answer.grader.js';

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

function isDrawioXml(value: string): boolean {
  return value.includes('<mxGraphModel') || value.includes('<mxfile');
}

interface RubricPass {
  itemKind: string;
  question: string;
  modelAnswer: string | null;
  studentAnswer: string;
  criteria: ScorableCriterion[];
  context?: string;
  /** A sub-question answered by drawing — graded on its own AI call against `DIAGRAM_RUBRIC`
   *  (over Mermaid text), never batched with the written parts' rubric. */
  drawn?: boolean;
}

/** Everything `buildRubricPasses` needs to turn one Description/Critical Thinking answer into one
 *  or more independent AI rubric calls. */
interface RubricGradingSpec {
  itemKind: string;
  question: string;
  modelAnswer: string;
  modelAnswerParts?: string[];
  studentAnswer: string;
  subQuestionCount?: number;
  /** Per sub-question, the diagram kind it is drawn as, or `null` for a written part. */
  partKinds?: readonly (PracticalKindValue | null)[];
  totalPoints: number;
  rubric: readonly StaticRubricCriterion[];
  context?: string;
}

/** `buildRubricPlan`'s output — which subquestions reach the AI and which are scored 0 without
 *  it, so one invalid part never blocks the parts the student *did* answer properly. */
interface RubricPlan {
  /** AI calls to run — only for subquestions that cleared the deterministic floor. */
  passes: RubricPass[];
  /** Parallel to `passes` — each pass's original subquestion index, so results stay labeled and
   *  ordered by their real position even though skipped parts never produce a pass. */
  passIndexes: number[];
  /** Subquestions that never reach the AI — too short/empty, scored 0 deterministically. */
  skippedIndexes: number[];
  multiPart: boolean;
  /** The item's own question text (no per-part suffix) — what the one batched multi-part AI
   *  request is built from. Set only for multi-part plans. */
  sharedQuestion?: string;
}

/** The single-pass plan shared by single-part free-text answers and practical (diagram/code)
 *  answers: one AI call against the whole answer, nothing skipped. */
function singlePassPlan(spec: Omit<RubricGradingSpec, 'subQuestionCount'>): RubricPlan {
  return {
    passes: [
      {
        itemKind: spec.itemKind,
        question: spec.question,
        modelAnswer: spec.modelAnswer,
        studentAnswer: spec.studentAnswer,
        criteria: fromStaticRubric(spec.rubric, spec.totalPoints),
        context: spec.context,
      },
    ],
    passIndexes: [0],
    skippedIndexes: [],
    multiPart: false,
  };
}

/**
 * @description Splits one answer into its rubric AI call(s) and its deterministically-rejected
 * parts. A single-part item (no `subQuestionCount`, or exactly 1) is one call against the whole
 * answer — or, if it fails `validateFreeTextResponse`'s floor, no call at all. A multi-part item
 * grades only the subquestions that individually clear the floor, each against its own slice of
 * the student's answer (`decodeSubAnswers`) and model answer (`modelAnswerParts`), with the
 * rubric's points split evenly across subquestions; a part that doesn't clear the floor is never
 * sent to the AI and is scored 0 on that part alone — the other, properly-answered parts still
 * get graded.
 */
function buildRubricPlan(spec: RubricGradingSpec): RubricPlan {
  const count = spec.subQuestionCount && spec.subQuestionCount > 1 ? spec.subQuestionCount : 1;
  const drawn = new Set(
    (spec.partKinds ?? []).flatMap((kind, index) => (kind && count > 1 ? [index] : [])),
  );
  const validation = validateFreeTextResponse(spec.studentAnswer, count, drawn);

  if (count === 1) {
    if (!validation.valid) {
      return { passes: [], passIndexes: [], skippedIndexes: [0], multiPart: false };
    }
    return singlePassPlan(spec);
  }

  const studentParts = decodeSubAnswers(spec.studentAnswer, count);
  const modelParts = spec.modelAnswerParts ?? [];
  const pointsPerPart = spec.totalPoints / count;
  const passes: RubricPass[] = [];
  const passIndexes: number[] = [];
  const skippedIndexes: number[] = [];

  validation.parts.forEach((part, index) => {
    if (part.error !== null) {
      skippedIndexes.push(index);
      return;
    }
    if (drawn.has(index)) {
      // The AI only ever sees Mermaid text, never raw draw.io XML — same as a diagram item.
      if (!isDiagramNonBlank(studentParts[index]!)) {
        skippedIndexes.push(index);
        return;
      }
      passes.push({
        itemKind: 'Diagram Design',
        question: `${spec.question}\n\n(Grade sub-question ${index + 1} of ${count} only — ignore the other sub-questions.)`,
        // An older question's model answer for this part may still be a text description of the
        // diagram rather than draw.io XML; the AI is then given that text as is.
        modelAnswer: modelParts[index]
          ? isDrawioXml(modelParts[index]!)
            ? diagramToMermaid(parseDrawioXml(modelParts[index]!))
            : modelParts[index]!
          : null,
        studentAnswer: diagramToMermaid(parseDrawioXml(studentParts[index]!)),
        criteria: fromStaticRubric(DIAGRAM_RUBRIC, pointsPerPart),
        context: spec.context,
        drawn: true,
      });
      passIndexes.push(index);
      return;
    }
    passes.push({
      itemKind: spec.itemKind,
      question: `${spec.question}\n\n(Grade sub-question ${index + 1} of ${count} only — ignore the other sub-questions.)`,
      modelAnswer: modelParts[index] ?? null,
      studentAnswer: studentParts[index]!,
      criteria: fromStaticRubric(spec.rubric, pointsPerPart),
      context: spec.context,
    });
    passIndexes.push(index);
  });

  return { passes, passIndexes, skippedIndexes, multiPart: true, sharedQuestion: spec.question };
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
    matchedByIndex: [],
    feedback: null,
  };
}

function ungraded(base: ItemGradingResult): ItemGradingResult {
  return { ...base, status: 'ungraded', pointsAwarded: null, isCorrect: null };
}

const TOO_SHORT_FEEDBACK = 'This response is empty or too short to grade.';

function rejectTooShort(base: ItemGradingResult): ItemGradingResult {
  return {
    ...base,
    pointsAwarded: 0,
    isCorrect: false,
    methods: ['too-short'],
    feedback: TOO_SHORT_FEEDBACK,
  };
}

/**
 * @description Server-side grading for every item type, per the TOPCIT Question Types spec:
 * - **MCQ** — exact option match, 5 or 0.
 * - **Short Answer** — exact match only, one blank at a time (the candidates are already spelled
 *   out in the question text) — `10 / answers.length × matched`.
 * - **Description** — `validateFreeTextResponse` gates the AI call first (empty, under the
 *   word/char floor, or one blank subquestion → 0 points, `methods: ['too-short']`, no AI spent);
 *   otherwise AI rubric against the stored model answer, 30 pts — the question's own custom
 *   criteria/weights (`content.data.rubric`) when it has one, else the live `DESCRIPTIVE_RUBRIC`
 *   default. The 5-level scoring scale (match-percent thresholds, credit) is fixed either way —
 *   no per-item leniency pick (removed).
 * - **Critical Thinking** — same deterministic gate, then the same AI-rubric grading (including
 *   the same per-question custom-rubric-or-default resolution) as Description, against the item's
 *   own admin-adjustable `criticalThinkingScore`.
 *
 * - **Diagram / Code** (Practical Playground) — a blank canvas or comment-only code is `too-short`
 *   (no AI); otherwise the same AI-rubric flow (`DIAGRAM_RUBRIC` over Mermaid text, `CODE_RUBRIC`
 *   over source that is read, never executed) against the item's own score.
 *
 * The AI only ever returns per-criterion match percentages or concept ids — points are always
 * computed here (`rubric-score.util.ts`), so scoring is reproducible from the stored detail. When an
 * AI-only step fails, the result is `status: 'ungraded'` rather than a guessed score.
 */
@Injectable()
export class GradingService {
  constructor(private readonly aiGateway: AiGatewayService) {}

  /**
   * @param options.maxPoints - Per-paper points override (Simulation Exam): replaces the item's
   *   own fixed points, caps the awarded score, and is the total every rubric/short-answer split
   *   is taken from.
   */
  async grade(
    item: GradableItem,
    answer: PracticeItemAnswer,
    options?: { maxPoints?: number },
  ): Promise<ItemGradingResult> {
    const { content } = item;
    const maxPoints = options?.maxPoints ?? maxPointsFor(content);
    const base = emptyResult(maxPoints);

    if (content.type === 'multiple-choice' && answer.type === 'multiple-choice') {
      const isCorrect = answer.selectedOptionId === content.data.answer;
      return {
        ...base,
        pointsAwarded: isCorrect ? maxPoints : 0,
        isCorrect,
        methods: ['exact-match'],
      };
    }

    if (content.type === 'short-answer' && answer.type === 'short-answer') {
      const grade = gradeShortAnswer(content.data, answer.answers, maxPoints);
      return { ...base, ...grade };
    }

    if (content.type === 'description' && answer.type === 'description') {
      return this.withRubric(
        base,
        buildRubricPlan({
          itemKind: 'Description',
          question: questionWithContext(item),
          modelAnswer: content.data.modelAnswerText,
          modelAnswerParts: content.data.modelAnswerParts,
          studentAnswer: answer.text,
          subQuestionCount: content.data.subQuestionCount,
          partKinds: content.data.partKinds,
          totalPoints: maxPoints,
          rubric: content.data.rubric ?? DESCRIPTIVE_RUBRIC,
        }),
      );
    }

    if (content.type === 'critical-thinking' && answer.type === 'critical-thinking') {
      // Same AI-rubric grading as Description (rubric criteria deferred — see
      // `QuestionType.CRITICAL_THINKING` in schema.prisma), against the item's own
      // admin-adjustable `criticalThinkingScore`.
      return this.withRubric(
        base,
        buildRubricPlan({
          itemKind: 'Critical Thinking',
          question: questionWithContext(item),
          modelAnswer: content.data.modelAnswerText,
          modelAnswerParts: content.data.modelAnswerParts,
          studentAnswer: answer.text,
          subQuestionCount: content.data.subQuestionCount,
          partKinds: content.data.partKinds,
          totalPoints: maxPoints,
          rubric: content.data.rubric ?? DESCRIPTIVE_RUBRIC,
        }),
      );
    }

    if (content.type === 'diagram' && answer.type === 'diagram') {
      if (!isDiagramNonBlank(answer.xml)) return rejectTooShort(base);
      // The AI only ever sees Mermaid text, never raw draw.io XML.
      return this.withRubric(
        base,
        singlePassPlan({
          itemKind: 'Diagram Design',
          question: questionWithContext(item),
          modelAnswer: diagramToMermaid(parseDrawioXml(content.data.modelDiagramXml)),
          studentAnswer: diagramToMermaid(parseDrawioXml(answer.xml)),
          totalPoints: maxPoints,
          rubric: DIAGRAM_RUBRIC,
        }),
      );
    }

    if (content.type === 'code' && answer.type === 'code') {
      if (!isCodeNonBlank(answer.code)) return rejectTooShort(base);
      return this.withRubric(
        base,
        singlePassPlan({
          itemKind: 'Program Design / Coding',
          question: questionWithContext(item),
          modelAnswer: content.data.modelCode,
          studentAnswer: answer.code,
          totalPoints: maxPoints,
          rubric: CODE_RUBRIC,
          // Trusted grader-side text (not the fenced student answer): the language the code is in.
          context: `Language: ${answer.language}`,
        }),
      );
    }

    // `parsePracticeItemAnswer` guarantees answer/item agreement before grading — reaching here
    // means a caller skipped it.
    throw new Error('Answer does not match the item type');
  }

  /**
   * @description Runs every AI-eligible pass concurrently (`Promise.all` — N subquestions means N
   * concurrent calls, not N sequential ones) and combines them with any deterministically-skipped
   * parts into one result. A pass that fails to *run* (AI error, not a validity skip) still leaves
   * the whole answer `ungraded` — a partial AI failure never produces a guessed partial score.
   * Skipped parts never risk that: they're 0 points and a standard message, decided before the AI
   * is ever called. If every part was skipped, this is the same as the old blanket reject.
   */
  private async withRubric(base: ItemGradingResult, plan: RubricPlan): Promise<ItemGradingResult> {
    if (plan.passes.length === 0) return rejectTooShort(base);

    const rubricResults = await this.runPasses(plan);
    if (!rubricResults) return ungraded({ ...base, methods: ['ai-rubric'] });

    const scores = rubricResults.flatMap((result, i) => {
      const subIndex = plan.passIndexes[i]!;
      return plan.multiPart
        ? result.scores.map((score) => ({
            ...score,
            criterionId: `q${subIndex + 1}-${score.criterionId}`,
            label: `Question ${subIndex + 1}: ${score.label}`,
          }))
        : result.scores;
    });

    // Feedback is keyed by subquestion index and sorted back into order before joining, so an
    // AI-graded part and a skipped part next to it still read top-to-bottom as Question 1, 2, 3…
    // rather than every skip landing at the end regardless of position.
    const feedbackByIndex = new Map<number, string>();
    rubricResults.forEach((result, i) => {
      if (!result.feedback) return;
      const subIndex = plan.passIndexes[i]!;
      feedbackByIndex.set(
        subIndex,
        plan.multiPart ? `Question ${subIndex + 1}: ${result.feedback}` : result.feedback,
      );
    });
    plan.skippedIndexes.forEach((index) => {
      feedbackByIndex.set(
        index,
        plan.multiPart ? `Question ${index + 1}: ${TOO_SHORT_FEEDBACK}` : TOO_SHORT_FEEDBACK,
      );
    });
    const feedback =
      [...feedbackByIndex.entries()]
        .sort(([a], [b]) => a - b)
        .map(([, text]) => text)
        .join('\n\n') || null;

    const methods: GradingMethod[] = [
      ...(scores.length > 0 ? (['ai-rubric'] as const) : []),
      ...(plan.skippedIndexes.length > 0 ? (['too-short'] as const) : []),
    ];

    const pointsAwarded = Math.min(base.maxPoints, sumRubricPoints(scores));
    return {
      ...base,
      pointsAwarded,
      isCorrect: pointsAwarded >= base.maxPoints,
      methods,
      rubric: scores,
      feedback,
    };
  }

  /**
   * One AI request for a multi-part answer with 2+ parts to grade (one call instead of one per
   * part — less quota used, fewer chances to fail), otherwise a single call. `null` when the AI
   * could not grade it: all or nothing, never a partial score.
   */
  private async runPasses(
    plan: RubricPlan,
  ): Promise<Array<{ scores: RubricCriterionScore[]; feedback: string | null }> | null> {
    type PassResult = { scores: RubricCriterionScore[]; feedback: string | null };
    // Drawn parts use their own rubric, so each is its own AI call; only the written parts share
    // one batched request. The results are put back in the plan's order.
    const written = plan.passes.flatMap((pass, i) => (pass.drawn ? [] : [i]));
    const drawn = plan.passes.flatMap((pass, i) => (pass.drawn ? [i] : []));
    const results: Array<PassResult | null> = plan.passes.map(() => null);

    const [writtenResults, drawnResults] = await Promise.all([
      this.runWrittenPasses(plan, written),
      Promise.all(drawn.map((i) => this.runRubric(plan.passes[i]!))),
    ]);
    if (!writtenResults || drawnResults.some((result) => result === null)) return null;
    written.forEach((passIndex, k) => (results[passIndex] = writtenResults[k]!));
    drawn.forEach((passIndex, k) => (results[passIndex] = drawnResults[k]!));
    return results as PassResult[];
  }

  /**
   * One AI request for a multi-part answer with 2+ written parts to grade (one call instead of one
   * per part — less quota used, fewer chances to fail), otherwise a single call. `null` when the AI
   * could not grade it: all or nothing, never a partial score.
   */
  private async runWrittenPasses(
    plan: RubricPlan,
    indexes: readonly number[],
  ): Promise<Array<{ scores: RubricCriterionScore[]; feedback: string | null }> | null> {
    const passes = indexes.map((i) => plan.passes[i]!);
    if (passes.length === 0) return [];
    if (!plan.multiPart || passes.length < 2) {
      const results = await Promise.all(passes.map((pass) => this.runRubric(pass)));
      return results.every((result) => result !== null)
        ? (results as Array<{ scores: RubricCriterionScore[]; feedback: string | null }>)
        : null;
    }

    const first = passes[0]!;
    const ai = await this.aiGateway.gradeWithRubricParts({
      itemKind: first.itemKind,
      question: plan.sharedQuestion ?? first.question,
      context: first.context,
      criteria: first.criteria.map(({ id, label, levels }) => ({ id, label, levels })),
      parts: passes.map((pass, k) => ({
        index: plan.passIndexes[indexes[k]!]!,
        modelAnswer: pass.modelAnswer,
        studentAnswer: pass.studentAnswer,
      })),
    });
    if (!ai.succeeded || ai.parts.length !== passes.length) return null;

    return passes.map((pass, k) => {
      const part = ai.parts[k]!;
      const matches = new Map(
        part.criteria.map((row) => [row.id, { matchPercent: row.matchPercent }]),
      );
      return { scores: scoreRubric(pass.criteria, matches), feedback: part.feedback };
    });
  }

  private async runRubric(
    pass: RubricPass,
  ): Promise<{ scores: RubricCriterionScore[]; feedback: string | null } | null> {
    const ai = await this.aiGateway.gradeWithRubric({
      itemKind: pass.itemKind,
      question: pass.question,
      modelAnswer: pass.modelAnswer,
      studentAnswer: pass.studentAnswer,
      criteria: pass.criteria.map(({ id, label, levels }) => ({ id, label, levels })),
      context: pass.context,
    });
    if (!ai.succeeded) return null;

    const matches = new Map(ai.criteria.map((row) => [row.id, { matchPercent: row.matchPercent }]));
    return { scores: scoreRubric(pass.criteria, matches), feedback: ai.feedback };
  }
}
