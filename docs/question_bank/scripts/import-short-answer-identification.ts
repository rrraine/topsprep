/**
 * One-off importer: the Short Answer / Identification rows in TOPSPREP_Question_Bank.xlsx ->
 * PracticeItem.
 *
 * Scope: Question Type === "Short Answer" AND Short Answer Type === "Identification" only, from
 * the "Copy of Question Bank 1" sheet (the merged sheet that actually has Short Answer Type /
 * Model Answer / Required Count populated — the plain "Question Bank" sheet doesn't). The other
 * Short Answer subtype, Written, is deliberately NOT imported here: WrittenContentData needs
 * structured grading data (concepts/reasons/misconceptions/aliasMap, see
 * packages/types/src/interfaces/short-answer-item.interface.ts) that the spreadsheet simply
 * doesn't have — only a free-text reference answer and a prose grading note. See
 * docs/question_bank/WRITTEN-SHORT-ANSWER-TODO.md for that follow-up list.
 *
 * Usage (from the repo root):
 *   pnpm import:short-answer-items              # dry run — validates + resolves topics, writes nothing
 *   pnpm import:short-answer-items -- --commit  # actually upserts into the database
 *
 * Idempotent: upserts on PracticeItem.questionCode (unique), so re-running after fixing a handful
 * of rows, or after the spreadsheet gets more rows, is safe.
 *
 * Topic resolution is by (Subsection code, Topic name), not Topic name alone — same reasoning as
 * import-mcq-items.ts (a couple of Topic names repeat across different Subsections in the real
 * syllabus taxonomy, packages/db/src/syllabus-taxonomy.json).
 *
 * Origin: every imported row is written as ItemOrigin.HUMAN_AUTHORED (design rule #3 only
 * requires AI-drafted items to route through review-queue/ — these are the capstone team's own
 * authored content per Generation Tracker, not AI drafts). The spreadsheet's Status/Reviewer/
 * Author columns are all blank, so this script can't confirm per-row sign-off itself — confirm
 * with the team that these rows are final before running with --commit.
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
const PLACEHOLDER_EXPLANATION = 'No additional explanation provided.';
const MAX_ALIASES = 7; // SHORT_ANSWER_MAX_ALIASES (@topsprep/types) — authoring-UI-enforced.

// Mirrors ContentBankService.fromContentBankDifficulty — easy/medium/hard bucket representatives,
// not the full 1-5 scale (DATA-MODEL.md's A2 difficulty-tier naming is still deferred). Same map
// import-mcq-items.ts uses.
const DIFFICULTY_MAP: Record<string, number> = { Easy: 2, Medium: 3, Hard: 4 };

interface ModelAnswer {
  id: number;
  text: string;
  aliases: string[];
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
  usedPlaceholderExplanation: boolean;
  requiredCount: number;
  answers: ModelAnswer[];
}

interface ImportPlan {
  questionCode: string;
  topicId: string;
  subtopicId: string | null;
  difficulty: number;
  question: string;
  explanation: string;
  contentData: { subtype: 'IDENTIFICATION'; requiredCount: number; answers: ModelAnswer[] };
}

/** Also strips the stray `[cite: 1, 7]` markers some rows carry — leftovers from however the
 *  sheet was drafted, meaningless to a student. Only `[cite:` brackets are touched, so the
 *  `[alias1, alias2]` lists `parseAnswerSegment` reads stay intact. */
function cell(row: Record<string, unknown>, column: string): string {
  const value = row[column];
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/\s*\[cite:[^\]]*\]/gi, '')
    .trim();
}

/** `"text [alias1, alias2]"` -> `{ text, aliases }`; no brackets -> `{ text, aliases: [] }`. */
function parseAnswerSegment(segment: string): { text: string; aliases: string[] } {
  const match = /^(.*?)\s*\[(.*)\]$/.exec(segment);
  if (!match) return { text: segment, aliases: [] };
  const [, text, aliasList] = match;
  const aliases = (aliasList ?? '')
    .split(',')
    .map((alias) => alias.trim())
    .filter(Boolean);
  return { text: (text ?? '').trim(), aliases };
}

/** Reads + validates every Short Answer / Identification row. Returns every problem found rather
 *  than throwing on the first one, so a single pass tells you everything that needs fixing. */
function readIdentificationRows(): { rows: SourceRow[]; errors: string[] } {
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
    if (cell(row, 'Short Answer Type') !== 'Identification') return;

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

    const expectedOutput = cell(row, 'Expected Output');
    const answerExplanation = cell(row, 'Answer Explanation');
    let explanation = '';
    let usedPlaceholderExplanation = false;
    if (expectedOutput && expectedOutput !== 'N/A') explanation = expectedOutput;
    else if (answerExplanation && answerExplanation !== 'N/A') explanation = answerExplanation;
    else {
      explanation = PLACEHOLDER_EXPLANATION;
      usedPlaceholderExplanation = true;
    }

    const requiredCountRaw = cell(row, 'Required Count');
    const requiredCount = Number(requiredCountRaw);

    const modelAnswerRaw = cell(row, 'Model Answer');
    const answers = modelAnswerRaw
      .split('|')
      .map((segment) => segment.trim())
      .filter(Boolean)
      .map((segment, i) => {
        const { text, aliases } = parseAnswerSegment(segment);
        return { id: i + 1, text, aliases };
      });

    if (!questionCode) errors.push(`${label}: missing Question ID`);
    else if (seenCodes.has(questionCode)) errors.push(`${label}: duplicate Question ID`);
    else seenCodes.add(questionCode);

    if (!subsectionCode) errors.push(`${label}: missing/unparseable Subsection`);
    if (!topicName) errors.push(`${label}: missing Topic`);
    if (!questionText) errors.push(`${label}: missing Question text`);

    const difficulty = DIFFICULTY_MAP[difficultyLabel];
    if (!difficulty) errors.push(`${label}: unrecognized Difficulty "${difficultyLabel}"`);

    if (!modelAnswerRaw) errors.push(`${label}: missing Model Answer`);
    if (answers.length === 0) errors.push(`${label}: Model Answer produced no answers`);
    for (const answer of answers) {
      if (!answer.text) errors.push(`${label}: an answer segment has no text`);
      if (answer.aliases.length > MAX_ALIASES) {
        errors.push(`${label}: answer "${answer.text}" has more than ${MAX_ALIASES} aliases`);
      }
    }
    if (!Number.isInteger(requiredCount) || requiredCount < 1) {
      errors.push(`${label}: invalid Required Count "${requiredCountRaw}"`);
    } else if (requiredCount > answers.length) {
      errors.push(
        `${label}: Required Count (${requiredCount}) exceeds the number of answers (${answers.length})`,
      );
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
      usedPlaceholderExplanation,
      requiredCount,
      answers,
    });
  });

  return { rows, errors };
}

/** Builds the Topic/Subtopic lookup keyed by (Subsection code, Topic name) — see the file header
 *  comment on why name-only matching isn't good enough here. Identical to import-mcq-items.ts. */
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
): { plans: ImportPlan[]; errors: string[]; placeholderExplanationCount: number } {
  const plans: ImportPlan[] = [];
  const errors: string[] = [];
  let placeholderExplanationCount = 0;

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

    if (row.usedPlaceholderExplanation) placeholderExplanationCount++;

    plans.push({
      questionCode: row.questionCode,
      topicId: topic.id,
      subtopicId,
      difficulty: row.difficulty,
      question: row.question,
      explanation: row.explanation,
      contentData: {
        subtype: 'IDENTIFICATION',
        requiredCount: row.requiredCount,
        answers: row.answers,
      },
    });
  }

  return { plans, errors, placeholderExplanationCount };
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
        type: ItemType.SHORT_ANSWER,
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

  const { rows, errors: parseErrors } = readIdentificationRows();
  if (parseErrors.length > 0) {
    console.error(`Found ${parseErrors.length} problem(s) in the spreadsheet — writing nothing:\n`);
    parseErrors.forEach((error) => console.error(`  - ${error}`));
    process.exitCode = 1;
    return;
  }
  console.log(`Parsed ${rows.length} Short Answer / Identification rows from "${SHEET_NAME}".`);

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL }),
  });

  try {
    const topicIndex = await loadTopicIndex(prisma);
    const {
      plans,
      errors: resolutionErrors,
      placeholderExplanationCount,
    } = resolvePlans(rows, topicIndex);

    if (resolutionErrors.length > 0) {
      console.error(
        `Found ${resolutionErrors.length} topic-resolution problem(s) — writing nothing:\n`,
      );
      resolutionErrors.forEach((error) => console.error(`  - ${error}`));
      process.exitCode = 1;
      return;
    }
    console.log(`Resolved all ${plans.length} rows to a topic.`);
    if (placeholderExplanationCount > 0) {
      console.log(
        `Note: ${placeholderExplanationCount} row(s) had no "Expected Output"/"Answer Explanation" ` +
          `text and got the placeholder "${PLACEHOLDER_EXPLANATION}" — consider backfilling these later.`,
      );
    }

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
