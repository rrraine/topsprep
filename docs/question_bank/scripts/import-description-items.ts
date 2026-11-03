/**
 * One-off importer: the Description rows in TOPSPREP_Question_Bank.xlsx -> PracticeItem.
 *
 * Scope: Question Type === "Description" only, from the "Copy of Question Bank 1" sheet — 334
 * rows. Description is graded by AI rubric scoring (`DESCRIPTIVE_RUBRIC`) against the item's
 * shared `explanation` column, so `explanation` has to read as the model answer. Nothing novel is
 * authored, so these import the same way the Short Answer rows did: straight to a published
 * `PracticeItem`, origin HUMAN_AUTHORED.
 *
 * The sheet's answer columns aren't used consistently for Description rows — the same column
 * holds a written-out sample answer in one row, a "Key points: ..." list in another, and grading
 * rules ("2 points for ...", "Full credit requires ...") in a third. `buildExplanation` sorts that
 * out: the best sample answer, followed by the key-points list when there is one. Grading-rule
 * text is never used — it describes how to score, not what the answer is.
 *
 * `contentData` is `{ scenario, leniencyLevel: 'standard' }`. The sheet has no leniency column;
 * 'standard' is the middle band, and admins can change it per item afterwards. The scenario goes
 * in `contentData.scenario` (Description has its own field for it, which the grader passes to the
 * AI separately) rather than being folded into `question` the way the Short Answer imports do.
 *
 * Usage (from the repo root):
 *   pnpm import:description-items              # dry run — validates + resolves topics, writes nothing
 *   pnpm import:description-items -- --commit  # actually upserts into the database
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

// Matches DescriptiveContentDataDto's @MaxLength on `scenario`.
const MAX_SCENARIO_CHARS = 4_000;

// Search order for the written-out sample answer. "Evaluation Criteria" is left out on purpose —
// in Description rows it's almost always scoring guidance, even when it isn't phrased as rules.
const SAMPLE_COLUMNS = [
  'Sample Answer / Solution',
  'Expected Output',
  'Answer Explanation',
  'Correct Answer',
] as const;

// Search order for the "Key points: ..." checklist.
const KEY_POINTS_COLUMNS = [
  'Correct Answer',
  'Answer Explanation',
  'Expected Output',
  'Evaluation Criteria',
] as const;

type AnswerKind = 'keyPoints' | 'sample' | 'rubric' | 'prose';

interface SourceRow {
  label: string;
  questionCode: string;
  subsectionCode: string;
  topicName: string;
  subtopicName: string | null;
  difficulty: number;
  question: string;
  scenario: string | null;
  explanation: string;
  explanationSource: string;
}

interface ImportPlan {
  questionCode: string;
  topicId: string;
  subtopicId: string | null;
  difficulty: number;
  question: string;
  scenario: string | null;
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

function usable(text: string): boolean {
  return text !== '' && text !== 'N/A';
}

/** Tells apart the four kinds of text the answer columns hold. */
function classifyAnswer(text: string): AnswerKind {
  if (/^key points/i.test(text)) return 'keyPoints';
  if (/^sample answer\s*:/i.test(text)) return 'sample';
  if (
    /\b(full|partial|no) credit\b/i.test(text) ||
    /\b\d+\s*(pts?|points?)\b/i.test(text) ||
    /^award\b/i.test(text)
  ) {
    return 'rubric';
  }
  return 'prose';
}

/** Drops a leading `Sample answer:` label and the quote marks some rows wrap the answer in. */
function stripSampleLabel(text: string): string {
  return text
    .replace(/^sample answer\s*:\s*/i, '')
    .replace(/^["“]([\s\S]*)["”]$/, '$1')
    .trim();
}

/**
 * Builds `explanation` = best sample answer, then the key-points list (either may be missing).
 * `source` names where each part came from, for the dry-run summary.
 */
function buildExplanation(row: Record<string, unknown>): { text: string; source: string } {
  let sample: string | null = null;
  let sampleColumn: string | null = null;
  for (const column of SAMPLE_COLUMNS) {
    const text = cell(row, column);
    if (!usable(text)) continue;
    const kind = classifyAnswer(text);
    if (kind === 'sample' || kind === 'prose') {
      sample = stripSampleLabel(text);
      sampleColumn = column;
      break;
    }
  }

  let keyPoints: string | null = null;
  for (const column of KEY_POINTS_COLUMNS) {
    const text = cell(row, column);
    if (usable(text) && classifyAnswer(text) === 'keyPoints') {
      keyPoints = text;
      break;
    }
  }

  const text = [sample, keyPoints].filter((part): part is string => !!part).join('\n\n');
  const source = `${sampleColumn ?? 'no sample'}${keyPoints ? ' + key points' : ''}`;
  return { text, source };
}

/** Reads + validates every Description row. Returns every problem found rather than throwing on
 *  the first one, so a single pass tells you everything that needs fixing. */
function readDescriptionRows(): { rows: SourceRow[]; errors: string[] } {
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
    if (cell(row, 'Question Type') !== 'Description') return;

    const excelRow = index + 2; // +1 for the header row, +1 for 1-based row numbers
    const questionCode = cell(row, 'Question ID');
    const label = questionCode || `Excel row ${excelRow}`;

    const subsectionCell = cell(row, 'Subsection');
    const subsectionCode = subsectionCell.split(' ')[0] ?? '';
    const topicName = cell(row, 'Topic');
    const subtopicRaw = cell(row, 'Subtopic');
    const subtopicName = usable(subtopicRaw) ? subtopicRaw : null;
    const difficultyLabel = cell(row, 'Difficulty');

    const question = cell(row, 'Question');
    const scenarioRaw = cell(row, 'Context / Scenario');
    const scenario = usable(scenarioRaw) ? scenarioRaw : null;
    const { text: explanation, source: explanationSource } = buildExplanation(row);

    if (!questionCode) errors.push(`${label}: missing Question ID`);
    else if (seenCodes.has(questionCode)) errors.push(`${label}: duplicate Question ID`);
    else seenCodes.add(questionCode);

    if (!subsectionCode) errors.push(`${label}: missing/unparseable Subsection`);
    if (!topicName) errors.push(`${label}: missing Topic`);
    if (!question) errors.push(`${label}: missing Question text`);
    if (scenario && scenario.length > MAX_SCENARIO_CHARS) {
      errors.push(`${label}: Context / Scenario is over ${MAX_SCENARIO_CHARS} characters`);
    }
    if (!explanation) {
      errors.push(`${label}: no sample answer or key points in any answer column`);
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
      scenario,
      explanation,
      explanationSource,
    });
  });

  return { rows, errors };
}

/** Builds the Topic/Subtopic lookup keyed by (Subsection code, Topic name) — see the file header
 *  comment on why name-only matching isn't good enough here. Identical to the other scripts. */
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
      scenario: row.scenario,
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

  let created = 0;
  let updated = 0;
  for (const plan of plans) {
    // `scenario` moved out of contentData into the shared `context` column (a text block).
    const contentData = { leniencyLevel: 'standard' } satisfies Record<string, unknown>;
    const context = plan.scenario ? { type: 'text', markdown: plan.scenario } : undefined;

    await prisma.practiceItem.upsert({
      where: { questionCode: plan.questionCode },
      update: {
        topicId: plan.topicId,
        subtopicId: plan.subtopicId,
        difficulty: plan.difficulty,
        question: plan.question,
        explanation: plan.explanation,
        contentData: contentData as Prisma.InputJsonValue,
        context,
      },
      create: {
        questionCode: plan.questionCode,
        topicId: plan.topicId,
        subtopicId: plan.subtopicId,
        type: ItemType.DESCRIPTIVE,
        difficulty: plan.difficulty,
        question: plan.question,
        explanation: plan.explanation,
        contentData: contentData as Prisma.InputJsonValue,
        context,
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

  const { rows, errors: parseErrors } = readDescriptionRows();
  if (parseErrors.length > 0) {
    console.error(`Found ${parseErrors.length} problem(s) in the spreadsheet — writing nothing:\n`);
    parseErrors.forEach((error) => console.error(`  - ${error}`));
    process.exitCode = 1;
    return;
  }
  console.log(`Parsed ${rows.length} Description rows from "${SHEET_NAME}".`);

  const sourceCounts = new Map<string, number>();
  for (const row of rows) {
    sourceCounts.set(row.explanationSource, (sourceCounts.get(row.explanationSource) ?? 0) + 1);
  }
  console.log('Where each explanation came from:');
  for (const [source, count] of [...sourceCounts].sort((a, b) => b[1] - a[1])) {
    console.log(`  ${String(count).padStart(4)}  ${source}`);
  }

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
