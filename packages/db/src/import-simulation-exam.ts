import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { PrismaClient, PrismaPg, QuestionType, ReviewStatus, type Prisma } from './index.js';
import {
  isAllowedInputPath,
  validateSimulationExam,
  type PlannedSimulationItem,
} from './simulation-exam.util.js';

// See seed.ts — the monorepo root .env is the single source of truth.
const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, '../../../.env'), quiet: true });

const REPO_ROOT = resolve(__dirname, '../../..');
const QUESTION_IMAGES_DIR = resolve(REPO_ROOT, 'apps/student/public/question-images');

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL }),
});

// Prisma's default interactive-transaction timeout is 5 s. Over the internet to Neon, creating all
// the questions takes longer, and the timeout surfaces as a misleading foreign-key error.
const IMPORT_TRANSACTION_OPTIONS = { maxWait: 30_000, timeout: 120_000 };

const TYPE_BY_INPUT = {
  'multiple-choice': QuestionType.MULTIPLE_CHOICE,
  'short-answer': QuestionType.SHORT_ANSWER,
  description: QuestionType.DESCRIPTIVE,
  'critical-thinking': QuestionType.CRITICAL_THINKING,
} as const;

function readIfExists(path: string): Buffer | null {
  try {
    return readFileSync(path);
  } catch {
    return null;
  }
}

/** The `Question.create` data for one slot — always a DRAFT, never a QuestionItem. */
function questionData(
  item: PlannedSimulationItem,
  topicId: string,
  domainId: number,
): Parameters<PrismaClient['question']['create']>[0]['data'] {
  const { rows } = item;
  return {
    domainId,
    topicId,
    type: TYPE_BY_INPUT[item.input.type],
    questionText: item.input.question,
    aiExplanationText: item.explanation,
    criticalThinkingScore: rows.criticalThinkingScore,
    practicalKind: rows.practicalKind,
    ...(rows.mcqOption ? { mcqOption: { create: rows.mcqOption } } : {}),
    // `StaticRubricCriterion[]` is plain JSON-shaped data; Prisma's `InputJsonValue` just needs
    // the cast since it can't structurally see through `@topsprep/types`'s own interface.
    ...(rows.modelAnswer
      ? {
          modelAnswer: {
            create: {
              ...rows.modelAnswer,
              rubric: rows.modelAnswer.rubric as Prisma.InputJsonValue | undefined,
            },
          },
        }
      : {}),
    ...(rows.contextBlock ? { contextBlock: { create: rows.contextBlock } } : {}),
    questionDraft: { create: { status: ReviewStatus.DRAFT } },
  };
}

/**
 * Imports a PRIVATE, fixed simulation-exam paper from a JSON file (usage:
 * `import-simulation-exam.ts <private.json> [--dry-run]`). The file holds real exam material, so it
 * must live outside the repo or under the git-ignored `packages/db/seed-data/private/`; any other
 * path inside the repo is refused. Content-agnostic: nothing about the questions is logged.
 *
 * Each item may carry `number` (the original TOPCIT question number, whole number > 0) and `part`
 * (1, 2, 3… for a part of a multi-part number). If NO item has a `number`, it defaults to the item's
 * `position` with no part. Every part stays its own stored question; the numbers only group them.
 *
 * Every question lands as a `DRAFT` + `QuestionDraft` (never a `QuestionItem`, so nothing is
 * published) plus one `SimulationExamItem` per slot, all in ONE transaction. Idempotent by exam
 * name: an exam that already has items is left untouched; one with no items is reused.
 *
 * Order (so a failure never leaves orphan files): validate everything (no writes) -> copy the
 * image files (only ones not already identical on disk) -> run the transaction -> if it fails,
 * delete exactly the files this run copied. Images are copied into
 * `apps/student/public/question-images/simulation-<exam-slug>-<position>.<ext>`.
 * Like the practical importer, the target DB is whatever DIRECT_URL/DATABASE_URL points at.
 */
async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const file = args.find((arg) => !arg.startsWith('--'));
  if (!file) throw new Error('Usage: import-simulation-exam.ts <private.json> [--dry-run]');

  const inputPath = resolve(file);
  if (!isAllowedInputPath(inputPath, REPO_ROOT)) {
    throw new Error(
      'Refusing to read the input from a tracked folder. Keep it outside the repo or under packages/db/seed-data/private/ (git-ignored).',
    );
  }

  const json: unknown = JSON.parse(readFileSync(inputPath, 'utf8'));
  const rawCodes = new Set<string>();
  const rawItems = (json as { items?: unknown } | null)?.items;
  if (Array.isArray(rawItems)) {
    for (const item of rawItems as ({ topicCode?: unknown } | null)[]) {
      if (typeof item?.topicCode === 'string') rawCodes.add(item.topicCode);
    }
  }
  const topicRows = await prisma.topic.findMany({
    where: { code: { in: [...rawCodes] } },
    select: {
      id: true,
      code: true,
      subsection: { select: { section: { select: { domainId: true } } } },
    },
  });
  const topicByCode = new Map(topicRows.map((row) => [row.code, row]));

  const result = validateSimulationExam(json, {
    baseDir: dirname(inputPath),
    topicCodes: new Set(topicByCode.keys()),
    readFile: readIfExists,
    readExistingImage: (name) => readIfExists(resolve(QUESTION_IMAGES_DIR, name)),
  });
  if (!result.ok) {
    for (const message of result.errors) console.error(message);
    console.error(`Validation failed with ${result.errors.length} error(s). Nothing was written.`);
    process.exitCode = 1;
    return;
  }
  const { exam } = result;
  const imageCount = exam.items.filter((item) => item.image).length;
  const totalPoints = exam.items.reduce((sum, item) => sum + item.points, 0);
  const questionCount = new Set(exam.items.map((item) => item.displayNumber)).size;

  const existing = await prisma.simulationExam.findFirst({
    where: { name: exam.name },
    include: { _count: { select: { items: true } } },
  });
  if (existing && existing._count.items > 0) {
    console.warn(
      `A simulation exam with that name already has ${existing._count.items} item(s). Nothing to do.`,
    );
    return;
  }

  console.warn(
    `${dryRun ? 'Dry run: would import' : 'Importing'} ${exam.items.length} item(s) as ${questionCount} numbered question(s), ${totalPoints} total points, ${imageCount} image(s).`,
  );
  if (dryRun) return;

  // Copy images (only those not already identical on disk), remembering what WE created.
  const copied: string[] = [];
  try {
    mkdirSync(QUESTION_IMAGES_DIR, { recursive: true });
    for (const item of exam.items) {
      if (!item.image) continue;
      const target = resolve(QUESTION_IMAGES_DIR, item.image.targetName);
      if (existsSync(target)) continue; // validated identical
      copyFileSync(item.image.sourceAbs, target);
      copied.push(target);
    }

    await prisma.$transaction(async (tx) => {
      const examRow = existing ?? (await tx.simulationExam.create({ data: { name: exam.name } }));
      for (const item of exam.items) {
        const topic = topicByCode.get(item.topicCode)!;
        const question = await tx.question.create({
          data: questionData(item, topic.id, topic.subsection.section.domainId),
          select: { id: true },
        });
        await tx.simulationExamItem.create({
          data: {
            examId: examRow.id,
            questionId: question.id,
            position: item.position,
            points: item.points,
            displayNumber: item.displayNumber,
            partNumber: item.partNumber,
          },
        });
      }
    }, IMPORT_TRANSACTION_OPTIONS);
    console.warn(
      `Imported ${exam.items.length} draft question(s) and ${exam.items.length} paper slot(s). Review them in the review queue.`,
    );
  } catch (error) {
    for (const path of copied) rmSync(path, { force: true });
    throw error;
  }
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
