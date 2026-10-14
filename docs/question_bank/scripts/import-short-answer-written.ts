/**
 * One-off importer: the Short Answer / Written rows in TOPSPREP_Question_Bank.xlsx -> PracticeItem.
 *
 * Scope: Question Type === "Short Answer" AND Short Answer Type === "Written" only, from the
 * "Copy of Question Bank 1" sheet — 47 rows. These were deferred from
 * import-short-answer-identification.ts because `WrittenContentData` used to require structured
 * grading data (concepts/reasons/misconceptions) the spreadsheet doesn't have. That's since
 * changed: Written is now graded like Description — AI rubric scoring
 * (`SHORT_ANSWER_WRITTEN_RUBRIC`) against the item's shared `explanation` column — so
 * `contentData` is just `{ subtype: 'WRITTEN' }` and `explanation` is the spreadsheet's own
 * "Correct Answer" text, reused as-is. Nothing novel is authored, so these import the same way
 * Identification did: straight to a published `PracticeItem`, origin HUMAN_AUTHORED.
 *
 * Usage (from the repo root):
 *   pnpm import:short-answer-written-items              # dry run — validates + resolves topics, writes nothing
 *   pnpm import:short-answer-written-items -- --commit  # actually upserts into the database
 *
 * Idempotent: upserts on PracticeItem.questionCode (unique), so re-running after fixing a handful
 * of rows, or after the spreadsheet gets more rows, is safe.
 *
 * Topic resolution is by (Subsection code, Topic name), not Topic name alone — same reasoning as
 * import-mcq-items.ts/import-short-answer-identification.ts.
 */
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import XLSX from 'xlsx';
import {
  ItemOrigin,
  ItemType,
  PrismaClient,
  PrismaPg,
  type Prisma,
} from '../../../packages/db/src/index.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
// Monorepo root .env is the single source of truth (see packages/db/src/seed.ts) — three levels
// up from docs/question_bank/scripts/.
config({ path: resolve(__dirname, '../../../.env'), quiet: true });

const WORKBOOK_PATH = resolve(__dirname, '../TOPSPREP_Question_Bank.xlsx');
const SHEET_NAME = 'Copy of Question Bank 1';

// Mirrors ContentBankService.fromContentBankDifficulty — same map every other import script uses.
const DIFFICULTY_MAP: Record<string, number> = { Easy: 2, Medium: 3, Hard: 4 };

// `explanation` now doubles as the AI rubric's model answer (see this file's header comment), so
// it needs to read as one direct, complete answer. The spreadsheet's "Correct Answer" column is
// that for 45 of 47 rows — these two aren't (one is "N/A" with the real content only in
// "Expected Output"; the other is phrased as a grading note, not a direct answer) and get a
// hand-written replacement instead of a column-priority guess.
const EXPLANATION_OVERRIDES: Record<string, string> = {
  'M3-3.6.1.3-007':
    'The separation of duties (segregation of duties, SoD) principle is violated — one employee ' +
    'controls every step of the vendor-payment process (adding vendors, approving their invoices, ' +
    'and releasing payments to them), making it possible to commit fraud alone and hide it. The ' +
    'process should be split across different people so no single person can both create/approve ' +
    'a vendor payment and release it, which also makes mistakes or fraud far more likely to be caught.',
  'M2-2.2.4.1-006':
    'The foreign key goes on the "many" side: it is placed in the child/many table and points to ' +
    "the parent/one table's primary key.",
};

interface SourceRow {
  label: string;
  questionCode: string;
  subsectionCode: string;
  topicName: string;
  subtopicName: string | null;
  difficulty: number;
  question: string;
  explanation: string;
}

interface ImportPlan {
  questionCode: string;
  topicId: string;
  subtopicId: string | null;
  difficulty: number;
  question: string;
  explanation: string;
}

/** Also strips the stray `[cite: 1, 7]` markers some rows carry — leftovers from however the
 *  sheet was drafted, meaningless to a student reading the question or explanation. */
function cell(row: Record<string, unknown>, column: string): string {
  const value = row[column];
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/\s*\[cite:[^\]]*\]/gi, '')
    .trim();
}

/** Reads + validates every Short Answer / Written row. Returns every problem found rather than
 *  throwing on the first one, so a single pass tells you everything that needs fixing. */
function readWrittenRows(): { rows: SourceRow[]; errors: string[] } {
  const workbook = XLSX.readFile(WORKBOOK_PATH, { cellDates: true });
  const sheet = workbook.Sheets[SHEET_NAME];
  if (!sheet) throw new Error(`Sheet "${SHEET_NAME}" not found in ${WORKBOOK_PATH}`);

  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: null,
    raw: false,
  });
  const rows: SourceRow[] = [];
  const errors: string[] = [];
  const seenCodes = new Set<string>();

  raw.forEach((row, index) => {
    if (cell(row, 'Question Type') !== 'Short Answer') return;
    if (cell(row, 'Short Answer Type') !== 'Written') return;

    const excelRow = index + 2; // +1 for the header row, +1 for 1-based row numbers
    const questionCode = cell(row, 'Question ID');
    const label = questionCode || `Excel row ${excelRow}`;

    const subsectionCell = cell(row, 'Subsection');
    const subsectionCode = subsectionCell.split(' ')[0] ?? '';
    const topicName = cell(row, 'Topic');
    const subtopicRaw = cell(row, 'Subtopic');
    const subtopicName = subtopicRaw && subtopicRaw !== 'N/A' ? subtopicRaw : null;
    const difficultyLabel = cell(row, 'Difficulty');

    const scenario = cell(row, 'Context / Scenario');
    const questionText = cell(row, 'Question');
    const question =
      scenario && scenario !== 'N/A' ? `${scenario}\n\n${questionText}` : questionText;

    const correctAnswer = cell(row, 'Correct Answer');
    const expectedOutput = cell(row, 'Expected Output');
    const answerExplanation = cell(row, 'Answer Explanation');
    const explanation =
      EXPLANATION_OVERRIDES[questionCode] ??
      (correctAnswer && correctAnswer !== 'N/A'
        ? correctAnswer
        : expectedOutput && expectedOutput !== 'N/A'
          ? expectedOutput
          : answerExplanation);

    if (!questionCode) errors.push(`${label}: missing Question ID`);
    else if (seenCodes.has(questionCode)) errors.push(`${label}: duplicate Question ID`);
    else seenCodes.add(questionCode);

    if (!subsectionCode) errors.push(`${label}: missing/unparseable Subsection`);
    if (!topicName) errors.push(`${label}: missing Topic`);
    if (!questionText) errors.push(`${label}: missing Question text`);
    if (!explanation || explanation === 'N/A') {
      errors.push(
        `${label}: no usable answer text in Correct Answer/Expected Output/Answer Explanation`,
      );
    }

    const difficulty = DIFFICULTY_MAP[difficultyLabel];
    if (!difficulty) errors.push(`${label}: unrecognized Difficulty "${difficultyLabel}"`);

    rows.push({
      label,
      questionCode,
      subsectionCode,
      topicName,
      subtopicName,
      difficulty,
      question,
      explanation,
    });
  });

  return { rows, errors };
}

/** Builds the Topic/Subtopic lookup keyed by (Subsection code, Topic name) — see the file header
 *  comment on why name-only matching isn't good enough here. Identical to the other two scripts. */
async function loadTopicIndex(
  prisma: PrismaClient,
): Promise<Map<string, { id: string; subtopicIdByName: Map<string, string> }>> {
  const topics = await prisma.topic.findMany({
    include: { subsection: true, subtopics: true },
  });

  const index = new Map<string, { id: string; subtopicIdByName: Map<string, string> }>();
  for (const topic of topics) {
    const key = `${topic.subsection.code}::${topic.name}`;
    index.set(key, {
      id: topic.id,
      subtopicIdByName: new Map(topic.subtopics.map((subtopic) => [subtopic.name, subtopic.id])),
    });
  }
  return index;
}

function resolvePlans(
  rows: SourceRow[],
  topicIndex: Map<string, { id: string; subtopicIdByName: Map<string, string> }>,
): { plans: ImportPlan[]; errors: string[] } {
  const plans: ImportPlan[] = [];
  const errors: string[] = [];

  for (const row of rows) {
    const topic = topicIndex.get(`${row.subsectionCode}::${row.topicName}`);
    if (!topic) {
      errors.push(
        `${row.label}: no Topic named "${row.topicName}" under Subsection "${row.subsectionCode}" — ` +
          "either the taxonomy seed (pnpm --filter @topsprep/db seed) hasn't run, or the spreadsheet's " +
          'Topic/Subsection text has drifted from packages/db/src/syllabus-taxonomy.json',
      );
      continue;
    }

    let subtopicId: string | null = null;
    if (row.subtopicName) {
      subtopicId = topic.subtopicIdByName.get(row.subtopicName) ?? null;
      if (!subtopicId) {
        console.warn(
          `${row.label}: Subtopic "${row.subtopicName}" not found under Topic "${row.topicName}" — leaving subtopicId null`,
        );
      }
    }

    plans.push({
      questionCode: row.questionCode,
      topicId: topic.id,
      subtopicId,
      difficulty: row.difficulty,
      question: row.question,
      explanation: row.explanation,
    });
  }

  return { plans, errors };
}

async function writePlans(prisma: PrismaClient, plans: ImportPlan[]): Promise<void> {
  const existingCodes = new Set(
    (
      await prisma.practiceItem.findMany({
        where: { questionCode: { in: plans.map((plan) => plan.questionCode) } },
        select: { questionCode: true },
      })
    )
      .map((item) => item.questionCode)
      .filter((code): code is string => code !== null),
  );

  const contentData = { subtype: 'WRITTEN' } satisfies Record<string, unknown>;

  let created = 0;
  let updated = 0;
  for (const plan of plans) {
    await prisma.practiceItem.upsert({
      where: { questionCode: plan.questionCode },
      update: {
        topicId: plan.topicId,
        subtopicId: plan.subtopicId,
        difficulty: plan.difficulty,
        question: plan.question,
        explanation: plan.explanation,
        contentData: contentData as Prisma.InputJsonValue,
      },
      create: {
        questionCode: plan.questionCode,
        topicId: plan.topicId,
        subtopicId: plan.subtopicId,
        type: ItemType.SHORT_ANSWER,
        difficulty: plan.difficulty,
        question: plan.question,
        explanation: plan.explanation,
        contentData: contentData as Prisma.InputJsonValue,
        origin: ItemOrigin.HUMAN_AUTHORED,
      },
    });
    if (existingCodes.has(plan.questionCode)) updated++;
    else created++;
  }

  console.log(`Done — created ${created}, updated ${updated}.`);
}

async function main(): Promise<void> {
  const commit = process.argv.includes('--commit');

  const { rows, errors: parseErrors } = readWrittenRows();
  if (parseErrors.length > 0) {
    console.error(`Found ${parseErrors.length} problem(s) in the spreadsheet — writing nothing:\n`);
    parseErrors.forEach((error) => console.error(`  - ${error}`));
    process.exitCode = 1;
    return;
  }
  console.log(`Parsed ${rows.length} Short Answer / Written rows from "${SHEET_NAME}".`);

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL }),
  });

  try {
    const topicIndex = await loadTopicIndex(prisma);
    const { plans, errors: resolutionErrors } = resolvePlans(rows, topicIndex);

    if (resolutionErrors.length > 0) {
      console.error(
        `Found ${resolutionErrors.length} topic-resolution problem(s) — writing nothing:\n`,
      );
      resolutionErrors.forEach((error) => console.error(`  - ${error}`));
      process.exitCode = 1;
      return;
    }
    console.log(`Resolved all ${plans.length} rows to a topic.`);

    if (!commit) {
      console.log('\nDry run only — no database writes. Re-run with --commit to import.');
      return;
    }

    await writePlans(prisma, plans);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
