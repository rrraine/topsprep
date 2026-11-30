import { isAbsolute, relative, resolve, sep } from 'node:path';
import {
  buildQuestionChildRows,
  QuestionChildRowsError,
  type CreateContentBankItemInput,
  type PracticalKindValue,
  type QuestionChildRows,
} from '@topsprep/types';

/** Where a site-served question image lives (the Student app's `public/question-images/`). */
export const QUESTION_IMAGES_URL_PREFIX = '/question-images';

/** One validated, ready-to-write paper slot. */
export interface PlannedSimulationItem {
  position: number;
  /** The original TOPCIT question number this slot belongs to (several parts share one). */
  displayNumber: number;
  /** 1, 2, 3… for a part of a multi-part question; `null` for a single-part question. */
  partNumber: number | null;
  points: number;
  topicCode: string;
  /** `CreateContentBankItemInput`-shaped content (image context already points at the site path). */
  input: CreateContentBankItemInput;
  rows: QuestionChildRows;
  explanation: string;
  /** Set for an image context: the file to copy and what to call it. */
  image?: { sourceAbs: string; targetName: string };
}

export interface PlannedSimulationExam {
  name: string;
  items: PlannedSimulationItem[];
}

export type ValidationResult =
  { ok: true; exam: PlannedSimulationExam } | { ok: false; errors: string[] };

/** Everything the validator needs from the outside world, injected so it stays pure. */
export interface SimulationExamDeps {
  /** Folder the JSON lives in — relative `sourceFile` paths resolve against it. */
  baseDir: string;
  /** Every `Topic.code` that exists in the target database. */
  topicCodes: ReadonlySet<string>;
  /** File bytes, or `null` when the file does not exist / cannot be read. */
  readFile: (absPath: string) => Buffer | null;
  /** Bytes of an already-published question image of that name, or `null` when none. */
  readExistingImage: (targetName: string) => Buffer | null;
}

const TYPES = ['multiple-choice', 'short-answer', 'description', 'critical-thinking'] as const;
type ItemType = (typeof TYPES)[number];

/** Type-specific fields each item type may carry (besides the common ones). */
const TYPE_FIELDS: Record<ItemType, readonly string[]> = {
  'multiple-choice': ['options', 'correctAnswer'],
  'short-answer': ['shortAnswer'],
  description: ['description'],
  'critical-thinking': [
    'criticalThinking',
    'criticalThinkingScore',
    'practicalKind',
    'modelDiagramXml',
  ],
};
const ALL_TYPE_FIELDS = [...new Set(Object.values(TYPE_FIELDS).flat())];
const COMMON_FIELDS = [
  'position',
  'number',
  'part',
  'points',
  'topicCode',
  'type',
  'question',
  'explanation',
  'context',
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/** `Sample Paper #1` -> `sample-paper-1`. */
export function slugifyExamName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** `png`/`jpg` from the file's magic bytes, or `null` when it is neither. */
export function detectImageExtension(bytes: Buffer): 'png' | 'jpg' | null {
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) {
    return 'png';
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'jpg';
  }
  return null;
}

/**
 * @description The importer reads real exam material, so its input must be a private file: either
 * outside the repository, or under the git-ignored `packages/db/seed-data/private/`. Any other
 * path inside the repo is a tracked (committable) location and is refused.
 */
export function isAllowedInputPath(absPath: string, repoRoot: string): boolean {
  const toRepo = relative(repoRoot, absPath);
  if (toRepo.startsWith('..') || isAbsolute(toRepo)) return true;
  const privateDir = resolve(repoRoot, 'packages', 'db', 'seed-data', 'private');
  const toPrivate = relative(privateDir, absPath);
  return !toPrivate.startsWith('..') && !toPrivate.startsWith(sep) && toPrivate !== '';
}

/**
 * @description Checks the original question numbering across the whole paper. If NO item carries
 * a `number`, numbering defaults to the position (nothing to check). Otherwise every item must
 * have one, numbers must not go down along the positions, one number's items must sit together, a
 * number with several items has parts exactly 1..k (in position order), a number with one item has
 * no part, and the numbers run 1..N with none missing. Skipped when an entry already had an
 * invalid value (that entry's own error is reported instead).
 */
function numberingErrors(
  slots: { position: number; number?: number; part?: number }[],
  numberingValid: boolean,
): string[] {
  if (!numberingValid || !slots.some((slot) => slot.number !== undefined)) return [];
  const errors: string[] = [];
  if (slots.some((slot) => slot.number === undefined)) {
    return ['number is required on every item when any item has one'];
  }
  const ordered = [...slots].sort((a, b) => a.position - b.position);
  const groups = new Map<number, { position: number; part?: number }[]>();
  const closed = new Set<number>();
  let previous = 0;
  for (const slot of ordered) {
    const number = slot.number!;
    if (number !== previous) {
      if (closed.has(number)) {
        errors.push(`item ${slot.position}: items of number ${number} must sit next to each other`);
      } else if (number < previous) {
        errors.push(`item ${slot.position}: numbers must not go down (${previous} then ${number})`);
      }
      if (previous > 0) closed.add(previous);
      previous = number;
    }
    groups.set(number, [...(groups.get(number) ?? []), slot]);
  }
  for (const [number, group] of groups) {
    if (group.length === 1) {
      if (group[0]!.part !== undefined) {
        errors.push(`number ${number} has only one item, so it has no part`);
      }
    } else if (group.some((slot, index) => slot.part !== index + 1)) {
      errors.push(`number ${number}: parts must be 1 to ${group.length} in paper order`);
    }
  }
  const numbers = [...groups.keys()].sort((a, b) => a - b);
  if (numbers.some((number, index) => number !== index + 1)) {
    errors.push(`numbers must run 1 to ${numbers.length} with none missing`);
  }
  return errors;
}

/**
 * @description Validates a parsed simulation-exam file and maps it to write-ready rows. Collects
 * EVERY problem (labelled `item <position>` / `entry <n>`) instead of stopping at the first, and
 * never throws for bad input — the caller writes nothing unless `ok` is true. Child rows come
 * from the shared `buildQuestionChildRows`, so the rules match the admin Content Bank exactly.
 */
export function validateSimulationExam(json: unknown, deps: SimulationExamDeps): ValidationResult {
  const errors: string[] = [];
  if (!isRecord(json)) return { ok: false, errors: ['The file must be a JSON object'] };

  const name = typeof json.name === 'string' ? json.name.trim() : '';
  if (!name) errors.push('name is required');
  const slug = slugifyExamName(name);
  if (name && !slug) errors.push('name must contain letters or digits');

  if (!Array.isArray(json.items) || json.items.length === 0) {
    errors.push('items must contain at least one item');
    return { ok: false, errors };
  }

  const items: PlannedSimulationItem[] = [];
  const seenPositions = new Set<number>();
  const positions: number[] = [];
  /** Per entry with a usable position: its raw `number`/`part`, for the grouping checks. */
  const slots: { position: number; number?: number; part?: number }[] = [];
  let numberingValid = true;

  for (const [index, raw] of json.items.entries()) {
    const label = `entry ${index + 1}`;
    if (!isRecord(raw)) {
      errors.push(`${label}: must be an object`);
      continue;
    }
    const before = errors.length;
    const err = (message: string): void => {
      errors.push(`${label}: ${message}`);
    };

    // position
    if (!Number.isInteger(raw.position) || (raw.position as number) < 1) {
      err('position must be a whole number, 1 or more');
    } else if (seenPositions.has(raw.position as number)) {
      err(`duplicate position ${String(raw.position)}`);
    } else {
      seenPositions.add(raw.position as number);
      positions.push(raw.position as number);
    }
    // original question number + part
    const hasNumber = raw.number !== undefined;
    const numberOk = Number.isInteger(raw.number) && (raw.number as number) > 0;
    const partOk =
      raw.part === undefined || (Number.isInteger(raw.part) && (raw.part as number) > 0);
    if (hasNumber && !numberOk) err('number must be a whole number, 1 or more');
    if (!partOk) err('part must be a whole number, 1 or more');
    if (raw.part !== undefined && !hasNumber) err('part needs a number');
    if ((hasNumber && !numberOk) || !partOk) numberingValid = false;
    if (Number.isInteger(raw.position) && (raw.position as number) >= 1) {
      slots.push({
        position: raw.position as number,
        number: hasNumber && numberOk ? (raw.number as number) : undefined,
        part: raw.part !== undefined && partOk ? (raw.part as number) : undefined,
      });
    }
    // points
    if (!Number.isInteger(raw.points) || (raw.points as number) <= 0) {
      err('points must be a whole number greater than 0');
    }
    // topic
    if (!nonEmpty(raw.topicCode)) err('topicCode is required');
    else if (!deps.topicCodes.has(raw.topicCode)) err(`unknown topicCode ${raw.topicCode}`);
    // question + type
    if (!nonEmpty(raw.question)) err('question is required');
    const type = raw.type as ItemType;
    if (!TYPES.includes(type)) {
      err(`type must be one of ${TYPES.join(', ')}`);
    } else {
      const allowed = new Set([...COMMON_FIELDS, ...TYPE_FIELDS[type]]);
      for (const field of Object.keys(raw)) {
        if (ALL_TYPE_FIELDS.includes(field) && !allowed.has(field)) {
          err(`${field} is not allowed on a ${type} item`);
        }
      }
    }
    if (raw.explanation !== undefined && typeof raw.explanation !== 'string') {
      err('explanation must be text');
    }

    // context
    let context: CreateContentBankItemInput['context'] = null;
    let image: PlannedSimulationItem['image'];
    const rawContext = raw.context;
    if (rawContext !== undefined && rawContext !== null) {
      if (!isRecord(rawContext)) {
        err('context must be an object');
      } else if (rawContext.type === 'text') {
        if (!nonEmpty(rawContext.text)) err('context.text is required for a text context');
        else context = { type: 'text', markdown: rawContext.text };
      } else if (rawContext.type === 'image') {
        if (!nonEmpty(rawContext.altText)) err('context.altText is required for an image context');
        if (!nonEmpty(rawContext.sourceFile)) {
          err('context.sourceFile is required for an image context');
        } else if (nonEmpty(rawContext.altText) && slug && Number.isInteger(raw.position)) {
          const sourceAbs = resolve(deps.baseDir, rawContext.sourceFile);
          const bytes = deps.readFile(sourceAbs);
          const ext = bytes ? detectImageExtension(bytes) : null;
          if (!bytes) err(`image source not found: ${rawContext.sourceFile}`);
          else if (!ext) err(`image source must be a PNG or JPG: ${rawContext.sourceFile}`);
          else {
            const targetName = `simulation-${slug}-${String(raw.position)}.${ext}`;
            const existing = deps.readExistingImage(targetName);
            if (existing && !existing.equals(bytes)) {
              err(`${targetName} already exists with different content; refusing to overwrite`);
            }
            image = { sourceAbs, targetName };
            context = {
              type: 'image',
              imageUrl: `${QUESTION_IMAGES_URL_PREFIX}/${targetName}`,
              altText: rawContext.altText,
            };
          }
        }
      } else {
        err('context.type must be "text" or "image"');
      }
    }

    // Per-type rules and child rows — the shared builder, same as the admin API.
    if (errors.length === before && TYPES.includes(type)) {
      const input = {
        question: raw.question as string,
        context,
        topic: '',
        type,
        status: 'draft',
        aiExplanationText: typeof raw.explanation === 'string' ? raw.explanation : '',
        options: raw.options as string[] | undefined,
        correctAnswer: raw.correctAnswer as string | undefined,
        shortAnswer: raw.shortAnswer as CreateContentBankItemInput['shortAnswer'],
        description: raw.description as CreateContentBankItemInput['description'],
        criticalThinking: raw.criticalThinking as CreateContentBankItemInput['criticalThinking'],
        criticalThinkingScore: raw.criticalThinkingScore as number | undefined,
        practicalKind: raw.practicalKind as PracticalKindValue | undefined,
        modelDiagramXml: raw.modelDiagramXml as string | undefined,
      } as CreateContentBankItemInput;
      if (
        type === 'multiple-choice' &&
        Array.isArray(input.options) &&
        input.correctAnswer !== undefined &&
        !input.options.includes(input.correctAnswer)
      ) {
        err('correctAnswer must be one of the options');
      } else {
        try {
          const rows = buildQuestionChildRows(input);
          items.push({
            position: raw.position as number,
            displayNumber: hasNumber ? (raw.number as number) : (raw.position as number),
            partNumber: raw.part === undefined ? null : (raw.part as number),
            points: raw.points as number,
            topicCode: raw.topicCode as string,
            input,
            rows,
            explanation: input.aiExplanationText,
            image,
          });
        } catch (error) {
          if (error instanceof QuestionChildRowsError) err(error.message);
          else throw error;
        }
      }
    }
  }

  const sorted = [...positions].sort((a, b) => a - b);
  if (sorted.some((position, index) => position !== index + 1)) {
    errors.push(`positions must be contiguous from 1 to ${json.items.length} with none missing`);
  }

  errors.push(...numberingErrors(slots, numberingValid));

  if (errors.length > 0) return { ok: false, errors };
  items.sort((a, b) => a.position - b.position);
  return { ok: true, exam: { name, items } };
}
