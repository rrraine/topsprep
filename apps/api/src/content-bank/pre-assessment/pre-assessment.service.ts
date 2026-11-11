import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  ServiceUnavailableException,
  type OnModuleInit,
} from '@nestjs/common';
import {
  PRE_ASSESSMENT_IDK_CHOICE,
  type GradedPreAssessmentResponse,
  type PreAssessmentDomainScore,
  type PreAssessmentQuestion,
  type PreAssessmentResponseInput,
  type PreAssessmentReviewQuestion,
} from '@topsprep/types';
import { AppConfigService } from '../../config/index.js';
import {
  PRE_ASSESSMENT_DOMAINS,
  validatePreAssessmentFile,
  type PreAssessmentFile,
} from './pre-assessment.schema.js';
import { seededShuffle } from './seeded-shuffle.util.js';

/** A graded submission, ready for `ProgressSyncService.recordPreAssessmentResult`. */
export interface PreAssessmentGrading {
  version: number;
  form: string;
  responses: GradedPreAssessmentResponse[];
  domains: PreAssessmentDomainScore[];
  totalEarned: number;
  totalPossible: number;
}

const QUESTION_FILE = new URL('./pre-assessment.json', import.meta.url);

/**
 * @description Owns the pre-assessment question set (`pre-assessment.json`, the team's file).
 * Loads and validates it at startup — an invalid file stops the API from starting. Builds each
 * student's view (questions and options shuffled per student, answer keys and explanations
 * removed), applies the design-rule-3 review gate, and grades submissions. Never stores anything:
 * persistence is `progress-sync/`'s job.
 */
@Injectable()
export class PreAssessmentService implements OnModuleInit {
  private file: PreAssessmentFile | null = null;

  constructor(private readonly appConfig: AppConfigService) {}

  onModuleInit(): void {
    this.load(JSON.parse(readFileSync(fileURLToPath(QUESTION_FILE), 'utf8')) as unknown);
  }

  /** Validates and installs a question set — called at startup, and directly by tests. */
  load(raw: unknown): void {
    this.file = validatePreAssessmentFile(raw);
  }

  private get questionSet(): PreAssessmentFile {
    if (!this.file) throw new Error('Pre-assessment question set is not loaded');
    return this.file;
  }

  private get form(): string {
    return this.questionSet.items[0]?.form ?? 'A';
  }

  /** Design rule 3: in production, any unapproved item blocks both serving and grading. */
  private assertServable(): void {
    const unreviewed = this.questionSet.items.some((item) => item.reviewStatus !== 'approved');
    if (unreviewed && this.appConfig.isProduction) {
      throw new ServiceUnavailableException({
        statusCode: 503,
        code: 'PRE_ASSESSMENT_NOT_REVIEWED',
        message: "The pre-assessment isn't available yet",
      });
    }
  }

  /**
   * @description The questions as this student sees them. Outside production, pending items are
   * served with `unreviewed: true`; in production any pending item blocks the whole set.
   * @param userId - Seeds the per-student shuffle.
   */
  getStudentView(userId: string): {
    version: number;
    form: string;
    unreviewed: boolean;
    questions: PreAssessmentQuestion[];
  } {
    this.assertServable();
    const { meta, items } = this.questionSet;
    const unreviewed = items.some((item) => item.reviewStatus !== 'approved');

    const questions = seededShuffle(items, `${userId}:${meta.version}`).map((item) => ({
      id: item.id,
      domain: item.module,
      points: item.points,
      stem: item.stem,
      code: item.code,
      diagram: item.diagram,
      options: seededShuffle(
        item.options.map((text, index) => ({ id: String(index), text })),
        `${userId}:${meta.version}:${item.id}`,
      ),
    }));

    return { version: meta.version, form: this.form, unreviewed, questions };
  }

  /**
   * @description The review of a taken pre-assessment: each question in the order the student saw
   * it (same per-student shuffle as `getStudentView`), with their answer, the answer key, the
   * points earned and the explanation. Not gated on review status — a student who took it may see
   * their own answers. A question no longer in the file, or added after they took it, is left out.
   * @param userId - Seeds the same shuffle the student saw.
   * @param version - The question-set version they took.
   * @param responses - Their stored graded responses.
   */
  buildReview(
    userId: string,
    version: number,
    responses: GradedPreAssessmentResponse[],
  ): PreAssessmentReviewQuestion[] {
    const responseById = new Map(responses.map((response) => [response.questionId, response]));
    // Grading stores a response for every question, so one without a response was added to the
    // file after this student took it — leave it out rather than show it as skipped.
    const taken = seededShuffle(this.questionSet.items, `${userId}:${version}`).filter((item) =>
      responseById.has(item.id),
    );
    return taken.map((item, index) => {
      const response = responseById.get(item.id);
      const choice = response?.choice ?? null;
      const chosenOptionId = typeof choice === 'number' ? String(choice) : null;
      const outcome: PreAssessmentReviewQuestion['outcome'] =
        choice === null
          ? 'skipped'
          : choice === 'idk'
            ? 'idk'
            : choice === item.correctIndex
              ? 'correct'
              : 'wrong';
      return {
        id: item.id,
        number: index + 1,
        domain: item.module,
        points: item.points,
        earned: response?.earned ?? 0,
        stem: item.stem,
        code: item.code,
        diagram: item.diagram,
        options: seededShuffle(
          item.options.map((text, optionIndex) => ({ id: String(optionIndex), text })),
          `${userId}:${version}:${item.id}`,
        ),
        correctOptionId: String(item.correctIndex),
        chosenOptionId,
        outcome,
        explanation: item.explanation,
      };
    });
  }

  /**
   * @description Grades a submission against the answer keys. Skipped questions (absent from
   * `responses`) and "I don't know" score 0. Every question appears in the graded responses.
   * @param version - The question-set version the page was showing.
   * @param responses - The student's answers.
   */
  grade(version: number, responses: PreAssessmentResponseInput[]): PreAssessmentGrading {
    this.assertServable();
    const { meta, items } = this.questionSet;
    if (version !== meta.version) {
      throw new ConflictException({
        statusCode: 409,
        code: 'PRE_ASSESSMENT_VERSION_CHANGED',
        message: 'The questions were updated. Reload to start again.',
      });
    }

    const itemById = new Map(items.map((item) => [item.id, item]));
    const responseById = new Map<string, PreAssessmentResponseInput>();
    for (const response of responses) {
      const item = itemById.get(response.questionId);
      if (!item) throw new BadRequestException(`Unknown question ${response.questionId}`);
      if (responseById.has(response.questionId)) {
        throw new BadRequestException(`Duplicate response for ${response.questionId}`);
      }
      const validChoice =
        response.choice === PRE_ASSESSMENT_IDK_CHOICE ||
        (/^\d+$/.test(response.choice) && Number(response.choice) < item.options.length);
      if (!validChoice) throw new BadRequestException(`Invalid choice for ${response.questionId}`);
      if (!Number.isInteger(response.timeMs) || response.timeMs < 0) {
        throw new BadRequestException(`Invalid time for ${response.questionId}`);
      }
      responseById.set(response.questionId, response);
    }

    const domains = new Map(
      PRE_ASSESSMENT_DOMAINS.map((code) => [code, { code, earned: 0, possible: 0 }]),
    );
    const graded = items.map((item): GradedPreAssessmentResponse => {
      const response = responseById.get(item.id);
      const choice: GradedPreAssessmentResponse['choice'] = !response
        ? null
        : response.choice === PRE_ASSESSMENT_IDK_CHOICE
          ? 'idk'
          : Number(response.choice);
      const earned = choice === item.correctIndex ? item.points : 0;
      const domain = domains.get(item.module)!;
      domain.earned += earned;
      domain.possible += item.points;
      return {
        questionId: item.id,
        choice,
        timeMs: response?.timeMs ?? 0,
        earned,
        points: item.points,
        module: item.module,
        topicName: item.topicName,
      };
    });

    const domainScores = [...domains.values()];
    return {
      version: meta.version,
      form: this.form,
      responses: graded,
      domains: domainScores,
      totalEarned: domainScores.reduce((sum, domain) => sum + domain.earned, 0),
      totalPossible: domainScores.reduce((sum, domain) => sum + domain.possible, 0),
    };
  }
}
