/**
 * One-off importer: the Multiple Choice rows in TOPSPREP_Question_Bank.xlsx -> PracticeItem.
 *
 * Scope: Question Type === "Multiple Choice" only, from the "Question Bank" sheet. The other
 * question types (Short Answer, Description, Performance) don't have the shaped content
 * (contentData) their PracticeItem types require yet — see the Content Bank import review for
 * details. Don't widen this script to those types without re-checking that first.
 *
 * Usage (from the repo root):
 *   pnpm import:mcq-items              # dry run — validates + resolves topics, writes nothing
 *   pnpm import:mcq-items -- --commit  # actually upserts into the database
 *
 * Idempotent: upserts on PracticeItem.questionCode (unique), so re-running after fixing a
 * handful of rows, or after the spreadsheet gets more rows, is safe.
 *
 * `question` is `${Context / Scenario}\n\n${Question}` when the scenario isn't "N/A" — same
 * convention as the Short Answer/Coding/Diagramming importers. 317 of the 863 MCQ rows have a
 * real scenario; most Question cells already restate it, but some (e.g. a Python class definition
 * handed over as scenario text) only make sense with it, so this was previously dropped silently.
 *
 * Topic resolution is by (Subsection code, Topic name), not Topic name alone. Two Topic names
 * ("Requirements Management", "Key Management") repeat across different Subsections in the real
 * syllabus taxonomy (packages/db/src/syllabus-taxonomy.json) — name-only matching can't tell
 * those apart, unlike the single-item Admin "Add Question" CSV path (ContentBankService),
 * which only ever gets a flat row and has no choice but to accept that ambiguity.
 *
 * Origin: every imported row is written as ItemOrigin.HUMAN_AUTHORED (design rule #3 only
 * requires AI-drafted items to route through review-queue/ — these are the capstone team's own
 * authored content per Generation Tracker, not AI drafts). The spreadsheet's Status/Reviewer/
 * Author columns are all blank, so this script can't confirm per-row sign-off itself — confirm
 * with the team that "Complete" in Generation Tracker means these rows are final before running
 * with --commit.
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
const SHEET_NAME = 'Question Bank';
const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

// Mirrors ContentBankService.fromContentBankDifficulty — easy/medium/hard bucket representatives,
// not the full 1-5 scale (DATA-MODEL.md's A2 difficulty-tier naming is still deferred).
const DIFFICULTY_MAP: Record<string, number> = { Easy: 2, Medium: 3, Hard: 4 };

interface McqOption {
  id: string;
  text: string;
}

interface SourceRow {
  label: string;
  questionCode: string;
  subsectionCode: string;
  topicName: string;
  subtopicName: string | null;
  difficulty: number;
  question: string;
  explanation: string;
  options: McqOption[];
  answer: string;
}

interface ImportPlan {
  questionCode: string;
  topicId: string;
  subtopicId: string | null;
  difficulty: number;
  question: string;
  explanation: string;
  contentData: { options: McqOption[]; answer: string };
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

/** Reads + validates every Multiple Choice row. Returns every problem found rather than throwing
 *  on the first one, so a single pass tells you everything that needs fixing in the spreadsheet. */
function readMcqRows(): { rows: SourceRow[]; errors: string[] } {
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
    if (cell(row, 'Question Type') !== 'Multiple Choice') return;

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
    // Prepend the scenario the same way every other importer does (Short Answer, Coding,
    // Diagramming): some Question cells read standalone, but others reference the scenario
    // ("Consider the following node definition...") and are unanswerable without it.
    const question =
      scenario && scenario !== 'N/A' ? `${scenario}\n\n${questionText}` : questionText;
    const explanation = cell(row, 'Answer Explanation');
    const answer = cell(row, 'Correct Answer');
    const options = OPTION_LETTERS.map((id) => ({ id, text: cell(row, `Option ${id}`) }));

    if (!questionCode) errors.push(`${label}: missing Question ID`);
    else if (seenCodes.has(questionCode)) errors.push(`${label}: duplicate Question ID`);
    else seenCodes.add(questionCode);

    if (!subsectionCode) errors.push(`${label}: missing/unparseable Subsection`);
    if (!topicName) errors.push(`${label}: missing Topic`);
    if (!questionText) errors.push(`${label}: missing Question text`);
    if (!explanation) errors.push(`${label}: missing Answer Explanation`);

    const difficulty = DIFFICULTY_MAP[difficultyLabel];
    if (!difficulty) errors.push(`${label}: unrecognized Difficulty "${difficultyLabel}"`);

    for (const option of options) {
      if (!option.text) errors.push(`${label}: missing Option ${option.id}`);
    }
    if (!OPTION_LETTERS.includes(answer as (typeof OPTION_LETTERS)[number])) {
      errors.push(`${label}: Correct Answer "${answer}" is not one of A/B/C/D`);
    }

    rows.push({
      label,
      questionCode,
      subsectionCode,
      topicName,
      subtopicName,
      difficulty,
      question,
      explanation,
      options,
      answer,
    });
  });

  return { rows, errors };
}

/** Builds the Topic/Subtopic lookup keyed by (Subsection code, Topic name) — see the file header
 *  comment on why name-only matching isn't good enough here. */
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
      contentData: { options: row.options, answer: row.answer },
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
        contentData: plan.contentData as Prisma.InputJsonValue,
      },
      create: {
        questionCode: plan.questionCode,
        topicId: plan.topicId,
        subtopicId: plan.subtopicId,
        type: ItemType.MULTIPLE_CHOICE,
        difficulty: plan.difficulty,
        question: plan.question,
        explanation: plan.explanation,
        contentData: plan.contentData as Prisma.InputJsonValue,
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

  const { rows, errors: parseErrors } = readMcqRows();
  if (parseErrors.length > 0) {
    console.error(`Found ${parseErrors.length} problem(s) in the spreadsheet — writing nothing:\n`);
    parseErrors.forEach((error) => console.error(`  - ${error}`));
    process.exitCode = 1;
    return;
  }
  console.log(`Parsed ${rows.length} Multiple Choice rows from "${SHEET_NAME}".`);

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
