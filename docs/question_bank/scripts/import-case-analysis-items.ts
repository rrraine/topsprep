/**
 * One-off importer: the Performance / Case Analysis rows in TOPSPREP_Question_Bank.xlsx ->
 * PracticeItem.
 *
 * Scope: Question Type === "Performance" && Performance Type === "Case Analysis", from the
 * "Copy of Question Bank 1" sheet — 147 rows. Close to Description (a scenario + an open-ended
 * written answer, AI-graded against a model answer), but stored as `ItemType.PERFORMANCE` with
 * `RubricPerformanceContentData`: the grader reads `contentData.modelAnswer` (not `explanation`) and
 * scores against the item's own rubric.
 *
 * `contentData` is `{ subtype: 'CASE_ANALYSIS', scenario, modelAnswer, rubric }`:
 * - scenario: the sheet's "Context / Scenario" column.
 * - modelAnswer: `buildAnswers` below — the best written answer, then the row's "Expected
 *   Output" checklist so the AI still sees what this particular item expects.
 * - rubric: every item starts from the shared `CASE_ANALYSIS_RUBRIC` (docs/question_bank/TOPCIT
 *   Rubric.md) at 'standard' grading, resolved to `maxPoints`. The sheet's per-row "Evaluation
 *   Criteria" scoring rules ("(40%)", "2 points for ...") are not used — the shared rubric replaces
 *   them. Admins can edit any item's rubric afterwards.
 * - maxPoints: `scoreFor` below — the same formula import-coding-items.ts/import-diagram-items.ts use.
 *
 * `explanation` (shown after answering) = "Answer Explanation" when it holds prose that wasn't
 * already used as the model answer, else "Expected Output".
 *
 * Origin is HUMAN_AUTHORED, same as Description — except `M2-2.4.1.2-010`, an empty stub row whose
 * content was AI-drafted (Claude) and published without admin review at the project owner's
 * request (an exception to design rule #3, same as the Coding/Diagram imports). It's stored as
 * AI_DRAFTED so it can be found for a later review or rollback.
 *
 * Usage (from the repo root):
 *   pnpm import:case-analysis-items              # dry run — validates + resolves topics, writes nothing
 *   pnpm import:case-analysis-items -- --commit  # actually upserts into the database
 *
 * Idempotent: upserts on PracticeItem.questionCode (unique). Topic resolution is by (Subsection
 * code, Topic name), same as every other import script.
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
import {
  MAX_CODING_TOTAL_SCORE,
  MIN_CODING_TOTAL_SCORE,
} from '../../../packages/types/src/constants/coding-item.constant.js';
import { CASE_ANALYSIS_RUBRIC } from '../../../packages/types/src/constants/grading-rubric.constant.js';
import type { RubricPerformanceContentData } from '../../../packages/types/src/interfaces/performance-item.interface.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
// Monorepo root .env is the single source of truth (see packages/db/src/seed.ts) — three levels
// up from docs/question_bank/scripts/.
config({ path: resolve(__dirname, '../../../.env'), quiet: true });

const WORKBOOK_PATH = resolve(__dirname, '../TOPSPREP_Question_Bank.xlsx');
const SHEET_NAME = 'Copy of Question Bank 1';

// Mirrors ContentBankService.fromContentBankDifficulty — same map every other import script uses.
const DIFFICULTY_MAP: Record<string, number> = { Easy: 2, Medium: 3, Hard: 4 };

// Same formula as import-coding-items.ts: base for the difficulty + 2 points per estimated minute,
// rounded to the nearest 5 and clamped to 40–100.
const SCORE_BASE_BY_DIFFICULTY: Record<string, number> = { Easy: 30, Medium: 40, Hard: 50 };
const SCORE_POINTS_PER_MINUTE = 2;

// Matches the @MaxLength on `scenario` in the admin create DTO.
const MAX_SCENARIO_CHARS = 4_000;

// The one row whose content was AI-drafted to fill an empty stub (see the file header).
const AI_DRAFTED_CODES = new Set(['M2-2.4.1.2-010']);

// Search order for the written-out model answer. "Evaluation Criteria" comes before "Answer
// Explanation": in many Case Analysis rows it holds the detailed answer while Answer Explanation
// only describes what the answer should contain. Rubric-style text is skipped in every column.
const SAMPLE_COLUMNS = [
  'Sample Answer / Solution',
  'Evaluation Criteria',
  'Answer Explanation',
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
  explanation: string;
  answerSource: string;
  contentData: RubricPerformanceContentData;
}

interface ImportPlan {
  questionCode: string;
  topicId: string;
  subtopicId: string | null;
  difficulty: number;
  question: string;
  explanation: string;
  contentData: RubricPerformanceContentData;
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

/** Tells apart the kinds of text the answer columns hold. `(40%)`-style weightings count as
 *  rubric text too — Case Analysis rows use them where Description rows use "2 points for ...". */
function classifyAnswer(text: string): AnswerKind {
  if (/^key points/i.test(text)) return 'keyPoints';
  if (/^sample answer\s*:/i.test(text)) return 'sample';
  if (
    /\b(full|partial|no) credit\b/i.test(text) ||
    /\b\d+\s*(pts?|points?)\b/i.test(text) ||
    /\(\d+\s*%\)/.test(text) ||
    /^(award|evaluation criteria)\b/i.test(text)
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

function scoreFor(difficultyLabel: string, minutes: number): number {
  const raw = SCORE_BASE_BY_DIFFICULTY[difficultyLabel] + SCORE_POINTS_PER_MINUTE * minutes;
  const rounded = Math.round(raw / 5) * 5;
  return Math.min(MAX_CODING_TOTAL_SCORE, Math.max(MIN_CODING_TOTAL_SCORE, rounded));
}

/**
 * `modelAnswer` = best written answer, then the "Expected Output" checklist (either may be
 * missing). `explanation` = "Answer Explanation" prose not already used as the sample, else
 * "Expected Output". `source` names where the sample came from, for the dry-run summary.
 */
function buildAnswers(row: Record<string, unknown>): {
  modelAnswer: string;
  explanation: string;
  source: string;
} {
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

  const expectedRaw = cell(row, 'Expected Output');
  const expected = usable(expectedRaw) ? expectedRaw : null;
  const modelAnswer = [sample, expected ? `A complete answer covers: ${expected}` : null]
    .filter((part): part is string => !!part)
    .join('\n\n');

  const answerExplanation = cell(row, 'Answer Explanation');
  const explanation =
    sampleColumn !== 'Answer Explanation' &&
    usable(answerExplanation) &&
    classifyAnswer(answerExplanation) === 'prose'
      ? answerExplanation
      : (expected ?? sample ?? '');

  const source = `${sampleColumn ?? 'no sample'}${expected ? ' + expected output' : ''}`;
  return { modelAnswer, explanation, source };
}

/** The shared Case Analysis rubric resolved to this item's points — `fromItemRubric` rescales
 *  criterion points to `maxPoints` anyway, so the rounding here is cosmetic (admin display). */
function buildRubric(maxPoints: number): RubricPerformanceContentData['rubric'] {
  return {
    gradingLevel: 'standard',
    maxPoints,
    criteria: CASE_ANALYSIS_RUBRIC.map((criterion) => ({
      id: criterion.id,
      label: criterion.label,
      points: Math.round((criterion.weightPercent / 100) * maxPoints * 10) / 10,
      ...criterion.levels,
    })),
  };
}

/** Reads + validates every Case Analysis row. Returns every problem found rather than throwing on
 *  the first one, so a single pass tells you everything that needs fixing. */
function readCaseAnalysisRows(): { rows: SourceRow[]; errors: string[] } {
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
    if (cell(row, 'Question Type') !== 'Performance') return;
    if (cell(row, 'Performance Type') !== 'Case Analysis') return;

    const excelRow = index + 2; // +1 for the header row, +1 for 1-based row numbers
    const questionCode = cell(row, 'Question ID');
    const label = questionCode || `Excel row ${excelRow}`;

    const subsectionCell = cell(row, 'Subsection');
    const subsectionCode = subsectionCell.split(' ')[0] ?? '';
    const topicName = cell(row, 'Topic');
    const subtopicRaw = cell(row, 'Subtopic');
    const subtopicName = usable(subtopicRaw) ? subtopicRaw : null;
    const difficultyLabel = cell(row, 'Difficulty');
    const minutes = Number(cell(row, 'Estimated Time (minutes)'));

    const question = cell(row, 'Question');
    const scenarioRaw = cell(row, 'Context / Scenario');
    const scenario = usable(scenarioRaw) ? scenarioRaw : null;
    const { modelAnswer, explanation, source } = buildAnswers(row);

    if (!questionCode) errors.push(`${label}: missing Question ID`);
    else if (seenCodes.has(questionCode)) errors.push(`${label}: duplicate Question ID`);
    else seenCodes.add(questionCode);

    if (!subsectionCode) errors.push(`${label}: missing/unparseable Subsection`);
    if (!topicName) errors.push(`${label}: missing Topic`);
    if (!question) errors.push(`${label}: missing Question text`);
    if (scenario && scenario.length > MAX_SCENARIO_CHARS) {
      errors.push(`${label}: Context / Scenario is over ${MAX_SCENARIO_CHARS} characters`);
    }
    if (!modelAnswer) errors.push(`${label}: no sample answer or expected output in any column`);
    if (!explanation) errors.push(`${label}: nothing usable for the explanation`);
    if (!Number.isFinite(minutes) || minutes <= 0) {
      errors.push(
        `${label}: unparseable Estimated Time "${cell(row, 'Estimated Time (minutes)')}"`,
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
      answerSource: source,
      contentData: {
        subtype: 'CASE_ANALYSIS',
        scenario,
        modelAnswer,
        rubric: buildRubric(difficulty ? scoreFor(difficultyLabel, minutes) : 0),
      },
    });
  });

  return { rows, errors };
}

/** Builds the Topic/Subtopic lookup keyed by (Subsection code, Topic name) — see
 *  import-mcq-items.ts on why name-only matching isn't good enough. Identical to the other scripts. */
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
      contentData: row.contentData,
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
    const origin = AI_DRAFTED_CODES.has(plan.questionCode)
      ? ItemOrigin.AI_DRAFTED
      : ItemOrigin.HUMAN_AUTHORED;
    // `scenario` moved out of contentData into the shared `context` column (a text block).
    const { scenario, ...content } = plan.contentData as unknown as Record<string, unknown> & {
      scenario?: string | null;
    };
    const contentData = content as Prisma.InputJsonValue;
    const context = scenario ? { type: 'text', markdown: scenario } : undefined;

    await prisma.practiceItem.upsert({
      where: { questionCode: plan.questionCode },
      update: {
        topicId: plan.topicId,
        subtopicId: plan.subtopicId,
        difficulty: plan.difficulty,
        question: plan.question,
        explanation: plan.explanation,
        contentData,
        context,
        origin,
      },
      create: {
        questionCode: plan.questionCode,
        topicId: plan.topicId,
        subtopicId: plan.subtopicId,
        type: ItemType.PERFORMANCE,
        difficulty: plan.difficulty,
        question: plan.question,
        explanation: plan.explanation,
        contentData,
        context,
        origin,
      },
    });
    if (existingCodes.has(plan.questionCode)) updated++;
    else created++;
  }

  console.log(`Done — created ${created}, updated ${updated}.`);
}

function printCounts(title: string, values: (string | number)[]): void {
  const counts = new Map<string | number, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  console.log(title);
  for (const [value, count] of [...counts].sort((a, b) => b[1] - a[1])) {
    console.log(`  ${String(count).padStart(4)}  ${value}`);
  }
}

async function main(): Promise<void> {
  const commit = process.argv.includes('--commit');

  const { rows, errors: parseErrors } = readCaseAnalysisRows();
  if (parseErrors.length > 0) {
    console.error(`Found ${parseErrors.length} problem(s) in the spreadsheet — writing nothing:\n`);
    parseErrors.forEach((error) => console.error(`  - ${error}`));
    process.exitCode = 1;
    return;
  }
  console.log(`Parsed ${rows.length} Case Analysis rows from "${SHEET_NAME}".`);
  printCounts(
    'Where each model answer came from:',
    rows.map((row) => row.answerSource),
  );
  printCounts(
    'Max points:',
    rows.map((row) => `${row.contentData.rubric.maxPoints} pts`),
  );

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
