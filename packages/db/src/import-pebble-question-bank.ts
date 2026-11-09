import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { FUZZY_MATCH_THRESHOLD, levenshteinDistance, normalizeSchoolName } from '@topsprep/types';
import XLSX from 'xlsx';
import { ContextType, PrismaClient, PrismaPg, QuestionType } from './index.js';

// See seed.ts — the monorepo root .env is the single source of truth.
const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, '../../../.env'), quiet: true });

const WORKBOOK_PATH = resolve(
  __dirname,
  '../../../docs/question_bank/Pebble_Question_Bank_Partial.xlsx',
);
const REPORT_PATH = resolve(__dirname, '../../../docs/question_bank/import-report.md');

// Source images the user drops in by hand, named `question_id_<Question placeholder id>_image.png`
// (the sheet's own `ContextBlockImage.id` is a separate, unrelated counter — don't key off it).
// Copied into the Student app's `public/` so Next.js serves them at a stable same-origin URL —
// this app has no real file-storage model yet (see `PracticeItemContext`'s doc comment).
const QUESTION_IMAGES_SOURCE_DIR = resolve(
  __dirname,
  '../../../docs/question_bank/Question Images',
);
const QUESTION_IMAGES_PUBLIC_DIR = resolve(
  __dirname,
  '../../../apps/student/public/question-images',
);
const QUESTION_IMAGES_URL_PREFIX = '/question-images';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL }),
});

// Namespaces a deterministic id to this one import source — re-running the script against the
// same spreadsheet row always produces the same `Question.id`, so it upserts in place instead of
// duplicating (no empty-table precondition needed, safe to re-run after fixing the source file).
const ID_NAMESPACE = 'pebble-question-bank-partial';

/** A stable, non-random UUID-shaped id derived from `key` — sha1-based, not true RFC 4122 v5
 *  (no `uuid` dependency needed), but deterministic and collision-safe enough for this purpose. */
function deterministicUuid(key: string): string {
  const hex = createHash('sha1').update(key).digest('hex').slice(0, 32);
  const bytes = hex.match(/.{2}/g)!;
  bytes[6] = ((parseInt(bytes[6]!, 16) & 0x0f) | 0x50).toString(16).padStart(2, '0'); // version 5
  bytes[8] = ((parseInt(bytes[8]!, 16) & 0x3f) | 0x80).toString(16).padStart(2, '0'); // variant
  const joined = bytes.join('');
  return `${joined.slice(0, 8)}-${joined.slice(8, 12)}-${joined.slice(12, 16)}-${joined.slice(16, 20)}-${joined.slice(20, 32)}`;
}

// --- Cell parsing helpers — the sheet mixes real nulls, the literal string "null", numbers typed
// as text, and JSON-array-ish strings with trailing commas (e.g. '[\n  "B",\n]'). ---

function cell(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  if (text.length === 0 || text.toLowerCase() === 'null') return null;
  return text;
}

function toInt(value: unknown): number | null {
  const text = cell(value);
  if (text === null) return null;
  const n = Number(text);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

/** Parses a cell like `'[\n  "A",\n  "B",\n]'` (note the trailing comma, invalid strict JSON)
 *  into a plain string array. Returns `[]` for a null/empty/unparseable cell. */
function parseStringArrayCell(value: unknown): string[] {
  const text = cell(value);
  if (text === null) return [];
  const cleaned = text.replace(/,(\s*[\]}])/g, '$1');
  try {
    const parsed: unknown = JSON.parse(cleaned);
    if (Array.isArray(parsed)) {
      return parsed.map((entry) => String(entry).trim()).filter((entry) => entry.length > 0);
    }
  } catch {
    // Not JSON — fall through to treating it as unparseable.
  }
  return [];
}

function toDate(value: unknown): Date {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  const text = cell(value);
  if (text) {
    const parsed = new Date(text);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

function rawSheetRows(workbook: XLSX.WorkBook, name: string): unknown[][] {
  const sheet = workbook.Sheets[name];
  if (!sheet) throw new Error(`Workbook has no "${name}" sheet`);
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: null });
  return rows.slice(1).filter((row) => row.some((v) => v !== null));
}

/** Rows that at least have a placeholder id — the id column anchors every lookup below. */
function sheetRows(workbook: XLSX.WorkBook, name: string): unknown[][] {
  return rawSheetRows(workbook, name).filter((row) => row[0] !== null && row[0] !== undefined);
}

const FALLBACK_ALT_TEXT = 'Reference image not available yet.';
const PLACEHOLDER_SUFFIX = '-placeholder';

/** Builds the Question-placeholder-id-keyed filename and copies every real image from
 *  `docs/question_bank/Question Images/` into the Student app's `public/question-images/` so
 *  they're reachable at `${QUESTION_IMAGES_URL_PREFIX}/<filename>`. Returns the set of filenames
 *  actually found on disk — `buildChildren` uses this to tell a real image apart from a question
 *  that merely claims `contextType = IMAGE` with nothing to back it yet. */
function copyQuestionImages(): Set<string> {
  mkdirSync(QUESTION_IMAGES_PUBLIC_DIR, { recursive: true });
  const filenames = existsSync(QUESTION_IMAGES_SOURCE_DIR)
    ? readdirSync(QUESTION_IMAGES_SOURCE_DIR)
    : [];
  for (const filename of filenames) {
    copyFileSync(
      resolve(QUESTION_IMAGES_SOURCE_DIR, filename),
      resolve(QUESTION_IMAGES_PUBLIC_DIR, filename),
    );
  }
  return new Set(filenames);
}

interface ImportReport {
  schoolsCreated: string[];
  schoolsSkippedAsDuplicate: Array<{ name: string; matchedExisting: string }>;
  questionsCreated: number;
  questionsUpdated: number;
  questionsSkipped: Array<{ placeholderId: number; reason: string }>;
  /** A question claimed a context block (image or text) but the sheet had no real data for it —
   *  an image fell back to a placeholder path + default altText; missing text got no context
   *  block at all (`context_blocks_textcode_scoped` requires non-null text for TEXTCODE). */
  questionsWithIncompleteContext: number[];
  imagesCopied: number;
  preTestQuestionsSkipped: number;
}

async function importSchools(workbook: XLSX.WorkBook, report: ImportReport): Promise<void> {
  const existing = await prisma.school.findMany({
    select: { id: true, name: true, normalizedName: true },
  });

  for (const row of sheetRows(workbook, 'School')) {
    const name = cell(row[1]);
    if (!name) continue;
    const normalizedName = normalizeSchoolName(name);

    const exact = existing.find((school) => school.normalizedName === normalizedName);
    if (exact) {
      report.schoolsSkippedAsDuplicate.push({ name, matchedExisting: exact.name });
      continue;
    }

    // Same fuzzy-match formula as `SchoolService.suggest` (@topsprep/types' shared
    // `levenshteinDistance`/`FUZZY_MATCH_THRESHOLD`) — avoids creating a near-duplicate (e.g. an
    // em-dash vs. hyphen variant of the same school) that the app's own dedup would never surface.
    const fuzzy = existing
      .map((school) => ({
        school,
        similarity:
          1 -
          levenshteinDistance(normalizedName, school.normalizedName) /
            Math.max(normalizedName.length, school.normalizedName.length),
      }))
      .filter(({ similarity }) => similarity >= FUZZY_MATCH_THRESHOLD)
      .sort((a, b) => b.similarity - a.similarity)[0];

    if (fuzzy) {
      report.schoolsSkippedAsDuplicate.push({ name, matchedExisting: fuzzy.school.name });
      continue;
    }

    const created = await prisma.school.create({
      data: { name, normalizedName, status: 'APPROVED' },
      select: { id: true, name: true, normalizedName: true },
    });
    existing.push(created);
    report.schoolsCreated.push(name);
  }
}

interface QuestionChildren {
  mcqOption?: { options: string[]; correctAnswer: string[] };
  modelAnswer?: { modelText: string[] };
  contextBlockCreate?: {
    contextType: ContextType;
    contextTextcode: string | null;
    image?: { imagePath: string; altText: string };
  };
  criticalThinkingScore: number | null;
}

/** Builds the type-specific child rows for one Question row. Routes by the schema's actual
 *  destination (not the sheet's column labels): MCQ -> `MCQOption`; Short Answer -> also
 *  `MCQOption` (empty `options`, `correctAnswer` holds the accepted answers); Descriptive/
 *  Critical Thinking -> `ModelAnswer`. */
function buildChildren(
  type: QuestionType,
  row: unknown[],
  contextBlockImagesById: Map<number, { imagePath: string | null; altText: string | null }>,
  availableImageFilenames: Set<string>,
  report: ImportReport,
  placeholderId: number,
): QuestionChildren {
  const contextTypeRaw = toInt(row[5]);
  let contextBlockCreate: QuestionChildren['contextBlockCreate'];
  if (contextTypeRaw === 1) {
    const contextTextcode = cell(row[6]);
    // `context_blocks_textcode_scoped` requires non-null text for TEXTCODE — a row that claims
    // this type but carries no text has nothing to show, so it gets no context block at all
    // rather than a fabricated placeholder paragraph.
    if (contextTextcode) {
      contextBlockCreate = { contextType: ContextType.TEXTCODE, contextTextcode };
    } else {
      report.questionsWithIncompleteContext.push(placeholderId);
    }
  } else if (contextTypeRaw === 2) {
    const imageId = toInt(row[7]);
    const image = imageId !== null ? contextBlockImagesById.get(imageId) : undefined;
    // The real image file on disk is named after the Question's own placeholder id, not the
    // sheet's unrelated `ContextBlockImage.id` counter — `image?.imagePath` (same convention) is
    // only a secondary source for the placeholder fallback name below.
    const filename = `question_id_${placeholderId}_image.png`;
    const altText = image?.altText ?? null;
    if (availableImageFilenames.has(filename)) {
      if (!altText) report.questionsWithIncompleteContext.push(placeholderId);
      contextBlockCreate = {
        contextType: ContextType.IMAGE,
        contextTextcode: null,
        image: {
          imagePath: `${QUESTION_IMAGES_URL_PREFIX}/${filename}`,
          altText: altText ?? FALLBACK_ALT_TEXT,
        },
      };
    } else {
      report.questionsWithIncompleteContext.push(placeholderId);
      const basePath = image?.imagePath ?? filename;
      contextBlockCreate = {
        contextType: ContextType.IMAGE,
        contextTextcode: null,
        image: {
          imagePath: `${basePath}${PLACEHOLDER_SUFFIX}`,
          altText: altText ?? FALLBACK_ALT_TEXT,
        },
      };
    }
  }

  if (type === QuestionType.MULTIPLE_CHOICE) {
    const options = parseStringArrayCell(row[8]);
    const correctAnswer = parseStringArrayCell(row[9]);
    return {
      mcqOption: { options, correctAnswer },
      contextBlockCreate,
      criticalThinkingScore: null,
    };
  }
  if (type === QuestionType.SHORT_ANSWER) {
    const correctAnswer = parseStringArrayCell(row[9]);
    return {
      mcqOption: { options: [], correctAnswer },
      contextBlockCreate,
      criticalThinkingScore: null,
    };
  }
  if (type === QuestionType.DESCRIPTIVE) {
    const modelText = parseStringArrayCell(row[10]);
    return { modelAnswer: { modelText }, contextBlockCreate, criticalThinkingScore: null };
  }
  const modelText = parseStringArrayCell(row[10]);
  return { modelAnswer: { modelText }, contextBlockCreate, criticalThinkingScore: toInt(row[12]) };
}

const QUESTION_TYPE_BY_CODE: Record<number, QuestionType> = {
  1: QuestionType.MULTIPLE_CHOICE,
  2: QuestionType.SHORT_ANSWER,
  3: QuestionType.DESCRIPTIVE,
  4: QuestionType.CRITICAL_THINKING,
};

async function importQuestions(
  workbook: XLSX.WorkBook,
  sheetName: string,
  domainIdByPlaceholder: Map<number, number>,
  topicIdByPlaceholder: Map<number, string>,
  contextBlockImagesById: Map<number, { imagePath: string | null; altText: string | null }>,
  availableImageFilenames: Set<string>,
  report: ImportReport,
): Promise<void> {
  for (const row of sheetRows(workbook, sheetName)) {
    const placeholderId = toInt(row[0]);
    const typeCode = toInt(row[3]);
    const questionText = cell(row[4]);
    if (placeholderId === null || typeCode === null || !questionText) {
      report.questionsSkipped.push({
        placeholderId: placeholderId ?? -1,
        reason: 'missing id/type/questionText',
      });
      continue;
    }
    const type = QUESTION_TYPE_BY_CODE[typeCode];
    if (!type) {
      report.questionsSkipped.push({ placeholderId, reason: `unknown type code ${typeCode}` });
      continue;
    }

    const domainPlaceholder = toInt(row[1]);
    const topicPlaceholder = toInt(row[2]);
    const domainId =
      domainPlaceholder !== null ? domainIdByPlaceholder.get(domainPlaceholder) : undefined;
    const topicId =
      topicPlaceholder !== null ? topicIdByPlaceholder.get(topicPlaceholder) : undefined;
    if (!domainId || !topicId) {
      report.questionsSkipped.push({
        placeholderId,
        reason: `could not resolve domain/topic (placeholder domainId=${domainPlaceholder}, topicId=${topicPlaceholder})`,
      });
      continue;
    }

    const aiExplanationText = cell(row[11]) ?? '';
    const createdAt = toDate(row[13]);
    const updatedAt = toDate(row[14]);
    const children = buildChildren(
      type,
      row,
      contextBlockImagesById,
      availableImageFilenames,
      report,
      placeholderId,
    );
    const questionId = deterministicUuid(`${ID_NAMESPACE}:question:${sheetName}:${placeholderId}`);

    const existing = await prisma.question.findUnique({
      where: { id: questionId },
      select: { id: true },
    });

    await prisma.$transaction([
      prisma.mCQOption.deleteMany({ where: { id: questionId } }),
      prisma.modelAnswer.deleteMany({ where: { id: questionId } }),
      prisma.contextBlockImage.deleteMany({ where: { id: questionId } }),
      prisma.contextBlock.deleteMany({ where: { id: questionId } }),
      prisma.question.upsert({
        where: { id: questionId },
        create: {
          id: questionId,
          domainId,
          topicId,
          type,
          questionText,
          aiExplanationText,
          criticalThinkingScore: children.criticalThinkingScore,
          createdAt,
          updatedAt,
          mcqOption: children.mcqOption ? { create: children.mcqOption } : undefined,
          modelAnswer: children.modelAnswer ? { create: children.modelAnswer } : undefined,
          contextBlock: children.contextBlockCreate
            ? {
                create: {
                  contextType: children.contextBlockCreate.contextType,
                  contextTextcode: children.contextBlockCreate.contextTextcode,
                  image: children.contextBlockCreate.image
                    ? { create: children.contextBlockCreate.image }
                    : undefined,
                },
              }
            : undefined,
          questionItem: { create: {} },
        },
        update: {
          domainId,
          topicId,
          type,
          questionText,
          aiExplanationText,
          criticalThinkingScore: children.criticalThinkingScore,
          updatedAt,
          mcqOption: children.mcqOption ? { create: children.mcqOption } : undefined,
          modelAnswer: children.modelAnswer ? { create: children.modelAnswer } : undefined,
          contextBlock: children.contextBlockCreate
            ? {
                create: {
                  contextType: children.contextBlockCreate.contextType,
                  contextTextcode: children.contextBlockCreate.contextTextcode,
                  image: children.contextBlockCreate.image
                    ? { create: children.contextBlockCreate.image }
                    : undefined,
                },
              }
            : undefined,
        },
      }),
    ]);

    if (existing) report.questionsUpdated += 1;
    else report.questionsCreated += 1;
  }
}

function writeReport(report: ImportReport): void {
  const lines: string[] = [
    '# Pebble Question Bank import report',
    '',
    `Run at: ${new Date().toISOString()}`,
    `Source: docs/question_bank/Pebble_Question_Bank_Partial.xlsx`,
    '',
    '## Schools',
    `- Created: ${report.schoolsCreated.length}`,
    ...report.schoolsCreated.map((name) => `  - ${name}`),
    `- Skipped as duplicate of an existing school: ${report.schoolsSkippedAsDuplicate.length}`,
    ...report.schoolsSkippedAsDuplicate.map(
      ({ name, matchedExisting }) => `  - "${name}" -> matched existing "${matchedExisting}"`,
    ),
    '',
    '## Context block images',
    `- Copied from docs/question_bank/Question Images/ into apps/student/public/question-images/: ${report.imagesCopied}`,
    '',
    '## Questions',
    `- Created: ${report.questionsCreated}`,
    `- Updated (already imported from a prior run): ${report.questionsUpdated}`,
    `- Skipped (missing/unresolvable data): ${report.questionsSkipped.length}`,
    ...report.questionsSkipped.map(
      ({ placeholderId, reason }) => `  - placeholder id ${placeholderId}: ${reason}`,
    ),
    `- Imported with incomplete context data (missing image/text, filled with a fallback or dropped): ${report.questionsWithIncompleteContext.length}`,
    ...(report.questionsWithIncompleteContext.length > 0
      ? [`  - placeholder ids: ${report.questionsWithIncompleteContext.join(', ')}`]
      : []),
    '',
    '## Pre-Test Questions tab',
    `- Skipped entirely: ${report.preTestQuestionsSkipped} row(s) present, none imported — this`,
    "  tab doesn't map to how `DiagnosticResult` actually works (that's graded against the static",
    '  `pre-assessment.json` file, not the `questions` table), and only 1 of them had any real',
    '  question content anyway (the rest are template rows with just a created/updated date).',
    '',
  ];
  mkdirSync(dirname(REPORT_PATH), { recursive: true });
  writeFileSync(REPORT_PATH, lines.join('\n'), 'utf-8');
}

async function main(): Promise<void> {
  const workbook = XLSX.readFile(WORKBOOK_PATH, { cellDates: true });
  const report: ImportReport = {
    schoolsCreated: [],
    schoolsSkippedAsDuplicate: [],
    questionsCreated: 0,
    questionsUpdated: 0,
    questionsSkipped: [],
    questionsWithIncompleteContext: [],
    imagesCopied: 0,
    preTestQuestionsSkipped: rawSheetRows(workbook, 'Pre-Test Questions').length,
  };

  const domains = await prisma.domain.findMany({ select: { id: true, code: true } });
  const domainIdByCode = new Map(domains.map((domain) => [domain.code, domain.id]));
  const domainIdByPlaceholder = new Map<number, number>();
  for (const row of sheetRows(workbook, 'Domain')) {
    const placeholderId = toInt(row[0]);
    const code = cell(row[2]);
    const realId = code ? domainIdByCode.get(code) : undefined;
    if (placeholderId !== null && realId !== undefined)
      domainIdByPlaceholder.set(placeholderId, realId);
  }

  const topics = await prisma.topic.findMany({ select: { id: true, code: true } });
  const topicIdByCode = new Map(topics.map((topic) => [topic.code, topic.id]));
  const topicIdByPlaceholder = new Map<number, string>();
  for (const row of sheetRows(workbook, 'Topic')) {
    const placeholderId = toInt(row[0]);
    const code = cell(row[3]);
    const realId = code ? topicIdByCode.get(code) : undefined;
    if (placeholderId !== null && realId !== undefined)
      topicIdByPlaceholder.set(placeholderId, realId);
  }

  const contextBlockImagesById = new Map<
    number,
    { imagePath: string | null; altText: string | null }
  >();
  for (const row of sheetRows(workbook, 'ContextBlockImage')) {
    const placeholderId = toInt(row[0]);
    if (placeholderId !== null) {
      contextBlockImagesById.set(placeholderId, { imagePath: cell(row[1]), altText: cell(row[2]) });
    }
  }

  const availableImageFilenames = copyQuestionImages();
  report.imagesCopied = availableImageFilenames.size;

  await importSchools(workbook, report);
  await importQuestions(
    workbook,
    'Question',
    domainIdByPlaceholder,
    topicIdByPlaceholder,
    contextBlockImagesById,
    availableImageFilenames,
    report,
  );

  writeReport(report);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
