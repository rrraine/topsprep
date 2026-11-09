import type { TopcitModuleCode } from '@topsprep/types';

export const PRE_ASSESSMENT_ITEM_COUNT = 20;
export const PRE_ASSESSMENT_ITEMS_PER_DOMAIN = 5;
export const PRE_ASSESSMENT_DOMAINS: readonly TopcitModuleCode[] = ['M1', 'M2', 'M3', 'M4'];

export type PreAssessmentDifficulty = 'easy' | 'medium' | 'hard';
export type PreAssessmentReviewStatus = 'pending_review' | 'approved';

const DIFFICULTIES: readonly PreAssessmentDifficulty[] = ['easy', 'medium', 'hard'];
const REVIEW_STATUSES: readonly PreAssessmentReviewStatus[] = ['pending_review', 'approved'];

export interface PreAssessmentMeta {
  name: string;
  version: number;
  totalPoints: number;
  pointsPerModule: number;
  difficultyPoints: Record<PreAssessmentDifficulty, number>;
  modules: Record<TopcitModuleCode, string>;
  rules: string[];
}

/** One question exactly as the team writes it in `pre-assessment.json`. */
export interface PreAssessmentItem {
  id: string;
  slot: string;
  module: TopcitModuleCode;
  subtopic: string;
  /** The real syllabus `Topic.name` this question tests — used to seed that specific topic's
   *  starting mastery estimate (and nearby topics, discounted by distance) instead of just the
   *  domain-wide average. Must exactly match a `Topic.name` in `packages/db/src/syllabus-taxonomy.json`
   *  within this item's `module`. */
  topicName: string;
  difficulty: PreAssessmentDifficulty;
  cognitive: string;
  format: string;
  stem: string;
  options: string[];
  correctIndex: number;
  points: number;
  explanation: string;
  code: { language: string; text: string } | null;
  diagram: { type: 'mermaid'; source: string } | null;
  form: string;
  reviewStatus: PreAssessmentReviewStatus;
  source: string;
  isDiagnostic: boolean;
  version: number;
}

export interface PreAssessmentFile {
  meta: PreAssessmentMeta;
  items: PreAssessmentItem[];
}

/** Thrown when the question file breaks a rule — lists every problem found. */
export class PreAssessmentFileError extends Error {
  constructor(readonly problems: string[]) {
    super(`pre-assessment.json is invalid:\n- ${problems.join('\n- ')}`);
    this.name = 'PreAssessmentFileError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1;
}

/**
 * @description Checks the team's question file against every rule in the spec (§2 Validation)
 * and returns it typed. Throws `PreAssessmentFileError` listing all problems at once.
 * @param raw - The parsed JSON.
 */
export function validatePreAssessmentFile(raw: unknown): PreAssessmentFile {
  if (!isRecord(raw)) throw new PreAssessmentFileError(['the file must be a JSON object']);
  const meta = raw.meta;
  if (!isRecord(meta)) throw new PreAssessmentFileError(['meta must be an object']);
  const items = raw.items;
  if (!Array.isArray(items)) throw new PreAssessmentFileError(['items must be an array']);

  const problems: string[] = [];

  if (!isPositiveInteger(meta.version))
    problems.push('meta.version must be a whole number of 1 or more');
  if (!isPositiveInteger(meta.totalPoints))
    problems.push('meta.totalPoints must be a whole number of 1 or more');
  if (!isPositiveInteger(meta.pointsPerModule)) {
    problems.push('meta.pointsPerModule must be a whole number of 1 or more');
  }
  const difficultyPoints = meta.difficultyPoints;
  if (
    !isRecord(difficultyPoints) ||
    !DIFFICULTIES.every((d) => isPositiveInteger(difficultyPoints[d]))
  ) {
    problems.push(
      'meta.difficultyPoints must give easy, medium and hard a whole number of 1 or more',
    );
  }
  const modules = meta.modules;
  if (
    !isRecord(modules) ||
    Object.keys(modules).sort().join(',') !== PRE_ASSESSMENT_DOMAINS.join(',') ||
    !PRE_ASSESSMENT_DOMAINS.every((code) => isNonEmptyString(modules[code]))
  ) {
    problems.push('meta.modules must name exactly M1, M2, M3 and M4');
  }

  if (items.length !== PRE_ASSESSMENT_ITEM_COUNT) {
    problems.push(
      `items must contain exactly ${PRE_ASSESSMENT_ITEM_COUNT} questions (found ${items.length})`,
    );
  }

  const ids = new Set<string>();
  const slots = new Set<string>();
  const forms = new Set<string>();
  const perDomain = new Map<string, { count: number; points: number }>();
  let totalPoints = 0;

  items.forEach((item, index) => {
    const label = isRecord(item) && isNonEmptyString(item.id) ? item.id : `items[${index}]`;
    if (!isRecord(item)) {
      problems.push(`${label} must be an object`);
      return;
    }

    if (!isNonEmptyString(item.id)) problems.push(`${label}: id must be a non-empty string`);
    else if (ids.has(item.id)) problems.push(`${label}: duplicate id`);
    else ids.add(item.id);

    if (!isNonEmptyString(item.slot)) problems.push(`${label}: slot must be a non-empty string`);
    else if (slots.has(item.slot)) problems.push(`${label}: duplicate slot ${item.slot}`);
    else slots.add(item.slot);

    const domain = item.module;
    const validDomain =
      typeof domain === 'string' && (PRE_ASSESSMENT_DOMAINS as readonly string[]).includes(domain);
    if (!validDomain) problems.push(`${label}: module must be one of M1, M2, M3, M4`);

    for (const field of [
      'subtopic',
      'topicName',
      'cognitive',
      'format',
      'source',
      'stem',
      'explanation',
    ] as const) {
      if (!isNonEmptyString(item[field]))
        problems.push(`${label}: ${field} must be a non-empty string`);
    }

    const options = item.options;
    const validOptions =
      Array.isArray(options) && options.length >= 2 && options.every(isNonEmptyString);
    if (!validOptions) problems.push(`${label}: options must be 2 or more non-empty strings`);
    else if (new Set(options).size !== options.length)
      problems.push(`${label}: options must be unique`);

    const correctIndex = item.correctIndex;
    if (
      !Array.isArray(options) ||
      typeof correctIndex !== 'number' ||
      !Number.isInteger(correctIndex) ||
      correctIndex < 0 ||
      correctIndex >= options.length
    ) {
      problems.push(`${label}: correctIndex must point at one of its options`);
    }

    const difficulty = item.difficulty;
    const validDifficulty =
      typeof difficulty === 'string' && (DIFFICULTIES as readonly string[]).includes(difficulty);
    if (!validDifficulty) problems.push(`${label}: difficulty must be easy, medium or hard`);

    if (!isPositiveInteger(item.points)) {
      problems.push(`${label}: points must be a whole number of 1 or more`);
    } else if (
      validDifficulty &&
      isRecord(difficultyPoints) &&
      difficultyPoints[difficulty] !== item.points
    ) {
      problems.push(
        `${label}: points (${item.points}) must equal meta.difficultyPoints.${difficulty} (${String(difficultyPoints[difficulty])})`,
      );
    }

    const code = item.code;
    if (
      code !== null &&
      !(isRecord(code) && isNonEmptyString(code.language) && isNonEmptyString(code.text))
    ) {
      problems.push(`${label}: code must be null or { language, text } with non-empty strings`);
    }
    const diagram = item.diagram;
    if (
      diagram !== null &&
      !(isRecord(diagram) && diagram.type === 'mermaid' && isNonEmptyString(diagram.source))
    ) {
      problems.push(
        `${label}: diagram must be null or { type: "mermaid", source } with a non-empty source`,
      );
    }

    if (
      typeof item.reviewStatus !== 'string' ||
      !(REVIEW_STATUSES as readonly string[]).includes(item.reviewStatus)
    ) {
      problems.push(`${label}: reviewStatus must be pending_review or approved`);
    }
    if (!isNonEmptyString(item.form)) problems.push(`${label}: form must be a non-empty string`);
    else forms.add(item.form);
    if (typeof item.isDiagnostic !== 'boolean')
      problems.push(`${label}: isDiagnostic must be true or false`);
    if (!isPositiveInteger(item.version))
      problems.push(`${label}: version must be a whole number of 1 or more`);

    if (validDomain && isPositiveInteger(item.points)) {
      const entry = perDomain.get(domain) ?? { count: 0, points: 0 };
      entry.count += 1;
      entry.points += item.points;
      perDomain.set(domain, entry);
      totalPoints += item.points;
    }
  });

  if (forms.size > 1)
    problems.push(`every item must have the same form (found ${[...forms].sort().join(', ')})`);

  for (const code of PRE_ASSESSMENT_DOMAINS) {
    const entry = perDomain.get(code) ?? { count: 0, points: 0 };
    if (entry.count !== PRE_ASSESSMENT_ITEMS_PER_DOMAIN) {
      problems.push(
        `${code} must have exactly ${PRE_ASSESSMENT_ITEMS_PER_DOMAIN} questions (found ${entry.count})`,
      );
    }
    if (isPositiveInteger(meta.pointsPerModule) && entry.points !== meta.pointsPerModule) {
      problems.push(
        `${code} points must add up to meta.pointsPerModule (${meta.pointsPerModule}); found ${entry.points}`,
      );
    }
  }
  if (isPositiveInteger(meta.totalPoints) && totalPoints !== meta.totalPoints) {
    problems.push(
      `all points must add up to meta.totalPoints (${meta.totalPoints}); found ${totalPoints}`,
    );
  }

  if (problems.length > 0) throw new PreAssessmentFileError(problems);
  return raw as unknown as PreAssessmentFile;
}
