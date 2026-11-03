/**
 * One-off importer: the Performance / UML / Diagram rows in TOPSPREP_Question_Bank.xlsx ->
 * PracticeItem.
 *
 * Scope: Question Type === "Performance" && Performance Type === "UML / Diagram", from the
 * "Copy of Question Bank 1" sheet — 5 rows. Graded like Description: the AI scores the student's
 * diagram against the static `DIAGRAMMING_RUBRIC` (docs/question_bank/TOPCIT Rubric.md), using
 * the item's `explanation` plus its reference diagram as the model answer.
 *
 * `contentData` is `{ subtype: 'UML_DIAGRAM', scenario, referenceDiagram, totalScore }`:
 * - scenario: the sheet's "Context / Scenario" column.
 * - referenceDiagram: `docs/question_bank/diagramming/<Question ID>.mmd` — the sheet only
 *   describes each diagram in words, so these Mermaid files were drawn from that text.
 * - totalScore: `scoreFor` below — the same formula import-coding-items.ts uses.
 *
 * `explanation` = the best written answer ("Sample Answer / Solution", else "Answer
 * Explanation"), then the "Expected Output" checklist. The sheet's per-row "Evaluation Criteria"
 * (e.g. "Total 15 points ...") is not used — the shared DIAGRAMMING_RUBRIC and the 40–100 point
 * range replace it.
 *
 * ⚠️ The reference diagrams are AI-drafted and published without admin review, at the project
 * owner's request (an exception to design rule #3, same as the Coding import). Rows are stored
 * with `origin = 'AI_DRAFTED'` so they can be found for a later review or rollback.
 *
 * Usage (from the repo root):
 *   pnpm import:diagram-items              # dry run — validates + resolves topics, writes nothing
 *   pnpm import:diagram-items -- --commit  # actually upserts into the database
 *
 * Idempotent: upserts on PracticeItem.questionCode (unique). Topic resolution is by (Subsection
 * code, Topic name), same as every other import script.
 */
import { existsSync, readFileSync } from 'node:fs';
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
  MAX_REFERENCE_DIAGRAM_CHARS,
  MIN_CODING_TOTAL_SCORE,
} from '../../../packages/types/src/constants/coding-item.constant.js';
import type { DiagramContentData } from '../../../packages/types/src/interfaces/performance-item.interface.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
// Monorepo root .env is the single source of truth (see packages/db/src/seed.ts) — three levels
// up from docs/question_bank/scripts/.
config({ path: resolve(__dirname, '../../../.env'), quiet: true });

const WORKBOOK_PATH = resolve(__dirname, '../TOPSPREP_Question_Bank.xlsx');
const SHEET_NAME = 'Copy of Question Bank 1';
const DIAGRAMS_DIR = resolve(__dirname, '../diagramming');

// Mirrors ContentBankService.fromContentBankDifficulty — same map every other import script uses.
const DIFFICULTY_MAP: Record<string, number> = { Easy: 2, Medium: 3, Hard: 4 };

// Same as import-coding-items.ts: base for the difficulty + 2 points per estimated minute,
// rounded to the nearest 5 and clamped to 40–100. Admins can change any score later in the
// Add/Edit Question modal.
const SCORE_BASE_BY_DIFFICULTY: Record<string, number> = { Easy: 30, Medium: 40, Hard: 50 };
const SCORE_POINTS_PER_MINUTE = 2;

// Matches the API's scenario cap for Description/Performance items.
const MAX_SCENARIO_CHARS = 4_000;

// First non-comment line of a Mermaid file names its diagram type.
const MERMAID_HEADER =
  /^(flowchart|graph|classDiagram|sequenceDiagram|erDiagram|stateDiagram(-v2)?)\b/;

interface SourceRow {
  label: string;
  questionCode: string;
  subsectionCode: string;
  topicName: string;
  subtopicName: string | null;
  difficulty: number;
  question: string;
  explanation: string;
  explanationSource: string;
  contentData: DiagramContentData;
}

interface ImportPlan {
  questionCode: string;
  topicId: string;
  subtopicId: string | null;
  difficulty: number;
  question: string;
  explanation: string;
  contentData: DiagramContentData;
}

/** Also strips the stray `[cite: 1, 7]` markers some rows carry — leftovers from however the
 *  sheet was drafted, meaningless to a student. */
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

function scoreFor(difficultyLabel: string, minutes: number): number {
  const raw = SCORE_BASE_BY_DIFFICULTY[difficultyLabel] + SCORE_POINTS_PER_MINUTE * minutes;
  const rounded = Math.round(raw / 5) * 5;
  return Math.min(MAX_CODING_TOTAL_SCORE, Math.max(MIN_CODING_TOTAL_SCORE, rounded));
}

/** Drops the `Diagram description:` / `Diagram:` label the sample answers start with. */
function stripDiagramLabel(text: string): string {
  return text.replace(/^diagram(\s+description)?\s*:\s*/i, '').trim();
}

/** `explanation` = the written answer, then the "Expected Output" checklist (either may be
 *  missing, not both). `source` names where each part came from, for the dry-run summary. */
function buildExplanation(row: Record<string, unknown>): { text: string; source: string } {
  let answer: string | null = null;
  let answerColumn: string | null = null;
  for (const column of ['Sample Answer / Solution', 'Answer Explanation']) {
    const text = cell(row, column);
    if (usable(text)) {
      answer = stripDiagramLabel(text);
      answerColumn = column;
      break;
    }
  }
  const expectedRaw = cell(row, 'Expected Output');
  const expected = usable(expectedRaw) ? `Expected diagram: ${expectedRaw}` : null;

  const text = [answer, expected].filter((part): part is string => !!part).join('\n\n');
  const source = `${answerColumn ?? 'no answer'}${expected ? ' + Expected Output' : ''}`;
  return { text, source };
}

/** Reads `diagramming/<code>.mmd`, or returns why it can't be used. */
function readReferenceDiagram(questionCode: string): { content: string } | { error: string } {
  const path = resolve(DIAGRAMS_DIR, `${questionCode}.mmd`);
  if (!existsSync(path))
    return { error: `missing reference diagram diagramming/${questionCode}.mmd` };
  const content = readFileSync(path, 'utf8').replace(/\r\n/g, '\n').trim();
  if (!content) return { error: `diagramming/${questionCode}.mmd is empty` };
  if (content.length > MAX_REFERENCE_DIAGRAM_CHARS) {
    return {
      error: `diagramming/${questionCode}.mmd is over ${MAX_REFERENCE_DIAGRAM_CHARS} chars`,
    };
  }
  const header = content
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line && !line.startsWith('%%'));
  if (!header || !MERMAID_HEADER.test(header)) {
    return { error: `diagramming/${questionCode}.mmd doesn't start with a Mermaid diagram type` };
  }
  return { content };
}

/** Reads + validates every UML/Diagram row. Returns every problem found rather than throwing on
 *  the first one, so a single pass tells you everything that needs fixing. */
function readDiagramRows(): { rows: SourceRow[]; errors: string[] } {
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
    if (cell(row, 'Performance Type') !== 'UML / Diagram') return;

    const excelRow = index + 2; // +1 for the header row, +1 for 1-based row numbers
    const questionCode = cell(row, 'Question ID');
    const label = questionCode || `Excel row ${excelRow}`;

    const subsectionCode = cell(row, 'Subsection').split(' ')[0] ?? '';
    const topicName = cell(row, 'Topic');
    const subtopicRaw = cell(row, 'Subtopic');
    const subtopicName = usable(subtopicRaw) ? subtopicRaw : null;
    const difficultyLabel = cell(row, 'Difficulty');
    const minutes = Number(cell(row, 'Estimated Time (minutes)'));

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
    if (!explanation) errors.push(`${label}: no sample answer or expected output to explain with`);

    const difficulty = DIFFICULTY_MAP[difficultyLabel];
    if (!difficulty) errors.push(`${label}: unrecognized Difficulty "${difficultyLabel}"`);
    if (!Number.isFinite(minutes) || minutes <= 0) {
      errors.push(`${label}: missing/invalid Estimated Time (minutes)`);
    }

    const diagram = questionCode ? readReferenceDiagram(questionCode) : { error: 'no Question ID' };
    if ('error' in diagram) errors.push(`${label}: ${diagram.error}`);

    rows.push({
      label,
      questionCode,
      subsectionCode,
      topicName,
      subtopicName,
      difficulty,
      question,
      explanation,
      explanationSource,
      contentData: {
        subtype: 'UML_DIAGRAM',
        scenario,
        referenceDiagram: {
          format: 'mermaid',
          fileName: `${questionCode}.mmd`,
          content: 'content' in diagram ? diagram.content : '',
        },
        totalScore: scoreFor(difficultyLabel, minutes),
      },
    });
  });

  return { rows, errors };
}

/** Builds the Topic/Subtopic lookup keyed by (Subsection code, Topic name). Identical to the
 *  other import scripts. */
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
        origin: ItemOrigin.AI_DRAFTED,
      },
    });
    if (existingCodes.has(plan.questionCode)) updated++;
    else created++;
  }

  console.log(`Done — created ${created}, updated ${updated}.`);
}

async function main(): Promise<void> {
  const commit = process.argv.includes('--commit');

  const { rows, errors: parseErrors } = readDiagramRows();
  if (parseErrors.length > 0) {
    console.error(`Found ${parseErrors.length} problem(s) in the spreadsheet — writing nothing:\n`);
    parseErrors.forEach((error) => console.error(`  - ${error}`));
    process.exitCode = 1;
    return;
  }
  console.log(`Parsed ${rows.length} UML/Diagram rows from "${SHEET_NAME}".`);
  for (const row of rows) {
    console.log(
      `  ${row.questionCode.padEnd(16)} ${String(row.contentData.totalScore).padStart(3)} pts  ` +
        `${row.contentData.referenceDiagram.fileName}  explanation: ${row.explanationSource}`,
    );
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
