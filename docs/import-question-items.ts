/**
 * Import the "question_items Table" tab of Pebble_Question_Bank_1.xlsx into the database.
 *
 * Run (from the backend package, where @prisma/client is generated):
 *   npx tsx scripts/import-question-items.ts --dry-run          # parse + validate only, no DB
 *   npx tsx scripts/import-question-items.ts                    # validate, then upsert
 *   npx tsx scripts/import-question-items.ts --skip-invalid     # import the valid rows, report the rest
 *   npx tsx scripts/import-question-items.ts --insert-only      # never overwrite existing rows
 *   npx tsx scripts/import-question-items.ts --file path/to/other.xlsx
 *
 * Needs:  npm i exceljs  &&  npm i -D tsx
 *
 * ── HANDOFF: what to change once the real Prisma schema is known ─────────────────────
 *  1. toDbRecord()        – rename/drop fields to match the model (search "ADAPT 1").
 *  2. writeAll()          – model name + unique key for upsert        (search "ADAPT 2").
 *  3. RESYNC_SEQUENCE_SQL – only if the PK is an autoincrement Int    (search "ADAPT 3").
 *  Everything above those (reading, cleaning, validation) should NOT need to change.
 *
 *  Notes
 *  - Import the lookup tabs first (domain → section → subsection → topic, question_type,
 *    contextblock_type, contextblock_image). This script only writes question items.
 *  - mcqOptions / correctAnswer / modelAnswerText are produced as string[]. That fits both
 *    `String[]` and `Json` columns. If the column is plain text, JSON.stringify them in toDbRecord().
 *  - Default mode is upsert, so a re-run overwrites DB edits made after the first import
 *    (e.g. via the Admin item CRUD). Use --insert-only once admins start editing.
 */
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import * as ExcelJS from 'exceljs';
import type { PrismaClient } from '@prisma/client';

// ───────────────────────────── Config ─────────────────────────────

const DEFAULT_FILE = './data/Pebble_Question_Bank_1.xlsx';
const SHEET = 'question_items Table';
const BATCH_SIZE = 100;

/** Lookup tabs used only to catch dangling foreign keys before the DB does. ID is in column A. */
const LOOKUP_SHEETS = {
  domain: 'domain Table',
  topic: 'topic Table',
  questionType: 'question_type Table',
  contextBlockType: 'contextblock_type Table',
  contextBlockImage: 'contextblock_image Table',
} as const;

/** ids as used in the workbook's lookup tabs. ADAPT if the DB seeds different ids. */
const QTYPE = { MCQ: 1, SHORT_ANSWER: 2, DESCRIPTIVE: 3, CRITICAL_THINKING: 4 } as const;
const CONTEXT = { TEXT: 1, IMAGE: 2 } as const;
const CT_SCORES = [40, 60, 80, 100]; // from question_type.max_points for Critical Thinking

/**
 * ADAPT 3 — if the PK is `Int @default(autoincrement())`, inserting explicit ids does NOT advance
 * the Postgres sequence, and the next admin-created item will collide. Set this, e.g.:
 *   `SELECT setval(pg_get_serial_sequence('"QuestionItem"', 'id'), (SELECT MAX(id) FROM "QuestionItem"))`
 * Leave null for uuid/cuid keys.
 */
const RESYNC_SEQUENCE_SQL: string | null = null;

// ─────────────────────── Sheet column → field map ───────────────────────
// Headers in the sheet carry notes like "(FK nullable - ...)". We match on the part before "(".
// If the sheet is renamed/reordered, only this map matters (columns are found by name, not position).

const COLUMN_MAP = {
  question_id: 'questionId',
  domain_id: 'domainId',
  topic_id: 'topicId',
  question_type_id: 'questionTypeId',
  question_text: 'questionText',
  contextblock_type_id: 'contextBlockTypeId',
  contextblock_textcode: 'contextBlockText',
  contextblock_image_id: 'contextBlockImageId', // appears TWICE in the sheet (cols H and I); must agree
  mcq_options: 'mcqOptions',
  correct_answer: 'correctAnswer',
  model_answer_text: 'modelAnswerText',
  ai_explanation_text: 'aiExplanationText',
  critical_thinking_score: 'criticalThinkingScore',
  created_at: 'createdAt',
  updated_at: 'updatedAt',
} as const;
type Field = (typeof COLUMN_MAP)[keyof typeof COLUMN_MAP];
const COLUMN_OF = Object.fromEntries(Object.entries(COLUMN_MAP).map(([col, field]) => [field, col])) as Record<Field, string>;

/** Cleaned row, still shaped like the sheet (not the DB). */
interface ParsedItem {
  questionId: number;
  domainId: number;
  topicId: number;
  questionTypeId: number;
  questionText: string;
  contextBlockTypeId: number | null;
  contextBlockText: string | null;
  contextBlockImageId: number | null;
  mcqOptions: string[] | null;
  correctAnswer: string[] | null;
  modelAnswerText: string[] | null;
  aiExplanationText: string;
  criticalThinkingScore: number | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

/** Which optional fields each question type must / must not have. */
const FIELD_RULES: Record<number, { required: Field[]; forbidden: Field[] }> = {
  [QTYPE.MCQ]: { required: ['mcqOptions', 'correctAnswer'], forbidden: ['modelAnswerText', 'criticalThinkingScore'] },
  [QTYPE.SHORT_ANSWER]: { required: ['correctAnswer'], forbidden: ['mcqOptions', 'modelAnswerText', 'criticalThinkingScore'] },
  [QTYPE.DESCRIPTIVE]: { required: ['modelAnswerText'], forbidden: ['mcqOptions', 'correctAnswer', 'criticalThinkingScore'] },
  [QTYPE.CRITICAL_THINKING]: { required: ['modelAnswerText', 'criticalThinkingScore'], forbidden: ['mcqOptions', 'correctAnswer'] },
};

// ───────────────────────────── Cell cleaning ─────────────────────────────
// The sheet is hand-edited: ids are sometimes "4" (text) and sometimes 4 (number), empty cells are
// sometimes the literal string "null", dates are sometimes real dates and sometimes "2026-10-27".

type Prim = string | number | Date | null;

function cellToPrimitive(v: ExcelJS.CellValue): Prim {
  if (v === null || v === undefined) return null;
  if (typeof v === 'string' || typeof v === 'number' || v instanceof Date) return v;
  if (typeof v === 'boolean') return String(v);
  const o = v as any;
  if (o.richText) return o.richText.map((t: { text: string }) => t.text).join('');
  if ('result' in o) return cellToPrimitive(o.result); // formula → cached result
  if (o.error) return String(o.error); // "#N/A" etc. → will fail validation with a clear message
  if (o.text !== undefined) return String(o.text); // hyperlink
  return String(v);
}

/** Trimmed string, with "", "null" → null and CRLF → LF. */
function text(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  const s = String(v).replace(/\r\n?/g, '\n').trim();
  return s === '' || s.toLowerCase() === 'null' ? null : s;
}

function int(v: unknown): number | null {
  const s = text(v);
  if (s === null) return null;
  const n = Number(s);
  if (!Number.isInteger(n)) throw new Error(`"${s}" is not a whole number`);
  return n;
}

function date(v: unknown): Date | null {
  if (v instanceof Date) return v;
  const s = text(v);
  if (s === null) return null;
  const d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T00:00:00Z`) : new Date(s);
  if (Number.isNaN(d.getTime())) throw new Error(`"${s}" is not a valid date`);
  return d;
}

/** Cells that are the same field in several columns (the duplicate image-id column): must agree. */
function one(values: unknown[]): unknown {
  const key = (v: unknown) => (v instanceof Date ? v.toISOString() : text(v));
  const present = values.filter((v) => key(v) !== null);
  if (new Set(present.map(key)).size > 1) throw new Error(`duplicate columns disagree (${present.map(key).join(' vs ')})`);
  return present[0] ?? null;
}

/**
 * Parse a JSON array cell. Tolerates the two mistakes found in the sheet:
 *   - trailing comma:            ["D",]
 *   - raw line breaks inside strings (valid in Excel, invalid in JSON)
 */
function stringArray(v: unknown): string[] | null {
  const s = text(v);
  if (s === null) return null;
  let out = '';
  let inStr = false;
  let esc = false;
  for (const ch of s) {
    if (inStr) {
      if (esc) { out += ch; esc = false; }
      else if (ch === '\\') { out += ch; esc = true; }
      else if (ch === '"') { out += ch; inStr = false; }
      else if (ch === '\n') out += '\\n';
      else if (ch === '\t') out += '\\t';
      else out += ch;
    } else {
      if (ch === '"') inStr = true;
      if (ch === ']' || ch === '}') out = out.replace(/,\s*$/, ''); // drop trailing comma
      out += ch;
    }
  }
  let parsed: unknown;
  try { parsed = JSON.parse(out); } catch { throw new Error('not a valid JSON array'); }
  if (!Array.isArray(parsed) || parsed.length === 0 || parsed.some((x) => typeof x !== 'string' || x.trim() === ''))
    throw new Error('must be a non-empty array of non-empty strings');
  return parsed.map((x: string) => x.replace(/\r\n?/g, '\n'));
}

// ───────────────────────────── Reading the sheet ─────────────────────────────

interface RawRow { rowNumber: number; fields: Record<Field, unknown[]> }

function readRows(wb: ExcelJS.Workbook): RawRow[] {
  const ws = wb.getWorksheet(SHEET);
  if (!ws) throw new Error(`Sheet "${SHEET}" not found. Found: ${wb.worksheets.map((w) => w.name).join(', ')}`);

  const cols = new Map<Field, number[]>();
  ws.getRow(1).eachCell((cell, col) => {
    const header = String(cellToPrimitive(cell.value) ?? '').split('(')[0].trim().toLowerCase();
    const field = (COLUMN_MAP as Record<string, Field>)[header];
    if (field) cols.set(field, [...(cols.get(field) ?? []), col]);
  });
  const missing = Object.entries(COLUMN_MAP).filter(([, f]) => !cols.has(f)).map(([h]) => h);
  if (missing.length) throw new Error(`Missing column(s) in "${SHEET}": ${missing.join(', ')}`);

  const rows: RawRow[] = [];
  for (let r = 2; r <= ws.rowCount; r++) { // the sheet is padded with empty rows up to 1000
    const row = ws.getRow(r);
    const fields = {} as Record<Field, unknown[]>;
    let hasData = false;
    for (const [field, colNums] of cols) {
      fields[field] = colNums.map((c) => cellToPrimitive(row.getCell(c).value));
      if (fields[field].some((v) => text(v) !== null || v instanceof Date)) hasData = true;
    }
    if (hasData) rows.push({ rowNumber: r, fields });
  }
  return rows;
}

type Lookups = Record<keyof typeof LOOKUP_SHEETS, Set<number>>;

function readLookups(wb: ExcelJS.Workbook): Lookups {
  const result = {} as Lookups;
  for (const [key, name] of Object.entries(LOOKUP_SHEETS)) {
    const ws = wb.getWorksheet(name);
    if (!ws) throw new Error(`Lookup sheet "${name}" not found`);
    const ids = new Set<number>();
    ws.eachRow((row, n) => {
      if (n === 1) return; // header
      const s = text(cellToPrimitive(row.getCell(1).value)); // "", "null", "NULL" → null
      if (s === null) return; // filler row with a null/blank id: ignore it
      if (Number.isInteger(Number(s))) ids.add(Number(s));
    });
    result[key as keyof Lookups] = ids;
  }
  return result;
}

// ───────────────────────────── Validation ─────────────────────────────

function parseRow(raw: RawRow, look: Lookups): { item: ParsedItem | null; errors: string[] } {
  const errors: string[] = [];
  const f = raw.fields;
  /** Run a parser; on failure record "<column>: <reason>" and keep going so all problems show at once. */
  const get = <T>(column: string, fn: () => T): T => {
    try { return fn(); } catch (e) { errors.push(`${column}: ${(e as Error).message}`); return null as T; }
  };
  const failed = (column: string) => errors.some((e) => e.startsWith(`${column}:`));
  const required = <T>(column: string, v: T | null): T => {
    if (v === null && !failed(column)) errors.push(`${column}: required`);
    return v as T;
  };
  const fk = (column: string, id: number | null, valid: Set<number>) => {
    if (id !== null && !valid.has(id)) errors.push(`${column}: ${id} does not exist in the workbook's lookup tab`);
  };

  const item: ParsedItem = {
    questionId: required('question_id', get('question_id', () => int(one(f.questionId)))),
    domainId: required('domain_id', get('domain_id', () => int(one(f.domainId)))),
    topicId: required('topic_id', get('topic_id', () => int(one(f.topicId)))),
    questionTypeId: required('question_type_id', get('question_type_id', () => int(one(f.questionTypeId)))),
    questionText: required('question_text', get('question_text', () => text(one(f.questionText)))),
    contextBlockTypeId: get('contextblock_type_id', () => int(one(f.contextBlockTypeId))),
    contextBlockText: get('contextblock_textcode', () => text(one(f.contextBlockText))),
    contextBlockImageId: get('contextblock_image_id', () => int(one(f.contextBlockImageId))),
    mcqOptions: get('mcq_options', () => stringArray(one(f.mcqOptions))),
    correctAnswer: get('correct_answer', () => stringArray(one(f.correctAnswer))),
    modelAnswerText: get('model_answer_text', () => stringArray(one(f.modelAnswerText))),
    aiExplanationText: required('ai_explanation_text', get('ai_explanation_text', () => text(one(f.aiExplanationText)))),
    criticalThinkingScore: get('critical_thinking_score', () => int(one(f.criticalThinkingScore))),
    createdAt: get('created_at', () => date(one(f.createdAt))),
    updatedAt: get('updated_at', () => date(one(f.updatedAt))),
  };

  // Foreign keys (checked against the workbook's own lookup tabs)
  fk('domain_id', item.domainId, look.domain);
  fk('topic_id', item.topicId, look.topic);
  fk('question_type_id', item.questionTypeId, look.questionType);
  fk('contextblock_type_id', item.contextBlockTypeId, look.contextBlockType);
  fk('contextblock_image_id', item.contextBlockImageId, look.contextBlockImage);

  // Context block: TEXT needs markdown text only, IMAGE needs an image id only, none needs neither
  const { contextBlockTypeId: ctx, contextBlockText: ctxText, contextBlockImageId: ctxImg } = item;
  if (ctx === null && (ctxText !== null || ctxImg !== null)) errors.push('contextblock_type_id: required when context text/image is given');
  if (ctx === CONTEXT.TEXT && (ctxText === null || ctxImg !== null)) errors.push('context block: TEXT type needs contextblock_textcode and no image id');
  if (ctx === CONTEXT.IMAGE && (ctxImg === null || ctxText !== null)) errors.push('context block: IMAGE type needs contextblock_image_id and no text');

  // Per-question-type fields
  const rules = FIELD_RULES[item.questionTypeId];
  if (rules) {
    for (const k of rules.required)
      if (item[k] === null && !failed(COLUMN_OF[k])) errors.push(`${COLUMN_OF[k]}: required for question type ${item.questionTypeId}`);
    for (const k of rules.forbidden)
      if (item[k] !== null) errors.push(`${COLUMN_OF[k]}: must be empty for question type ${item.questionTypeId}`);
  }
  if (item.questionTypeId === QTYPE.MCQ && item.mcqOptions && item.correctAnswer) {
    if (item.mcqOptions.length < 2) errors.push('mcq_options: needs at least 2 options');
    const bad = item.correctAnswer.filter((a) => !/^[A-Z]$/.test(a) || a.charCodeAt(0) - 65 >= item.mcqOptions!.length);
    if (bad.length) errors.push(`correct_answer: ${bad.join(', ')} is not a valid option letter`);
  }
  if (item.criticalThinkingScore !== null && !CT_SCORES.includes(item.criticalThinkingScore))
    errors.push(`critical_thinking_score: ${item.criticalThinkingScore} is not one of ${CT_SCORES.join('/')}`);

  return { item: errors.length ? null : item, errors };
}

// ───────────────────────────── Database write ─────────────────────────────

/**
 * ADAPT 1 — the ONLY place sheet fields are mapped to DB fields.
 * Rename/drop to match the Prisma model. Examples of likely edits:
 *   - no `domainId` column (domain derived via topic)  → delete that line
 *   - relations only (no scalar FK fields)             → topic: { connect: { id: i.topicId } }, etc.
 *   - plain-text columns instead of String[]/Json      → JSON.stringify(i.mcqOptions), etc.
 *   - createdAt/updatedAt are @default(now())/@updatedAt → delete those two lines
 *   - enum instead of question type id                  → map i.questionTypeId to the enum here
 */
function toDbRecord(i: ParsedItem) {
  return {
    id: i.questionId,
    domainId: i.domainId,
    topicId: i.topicId,
    questionTypeId: i.questionTypeId,
    questionText: i.questionText,
    contextBlockTypeId: i.contextBlockTypeId,
    contextBlockText: i.contextBlockText,
    contextBlockImageId: i.contextBlockImageId,
    mcqOptions: i.mcqOptions,
    correctAnswer: i.correctAnswer,
    modelAnswerText: i.modelAnswerText,
    aiExplanationText: i.aiExplanationText,
    criticalThinkingScore: i.criticalThinkingScore,
    createdAt: i.createdAt ?? undefined,
    updatedAt: i.updatedAt ?? undefined,
  };
}

/** ADAPT 2 — model name and unique key. A TypeScript error on `p.questionItem` means: rename it here. */
const model = (p: PrismaClient) => p.questionItem;
const uniqueKey = (rec: ReturnType<typeof toDbRecord>) => ({ id: rec.id });

async function writeAll(prisma: PrismaClient, items: ParsedItem[], insertOnly: boolean): Promise<number> {
  const records = items.map(toDbRecord);
  let written = 0;
  for (let i = 0; i < records.length; i += BATCH_SIZE) {
    const chunk = records.slice(i, i + BATCH_SIZE);
    if (insertOnly) {
      written += (await model(prisma).createMany({ data: chunk, skipDuplicates: true })).count;
    } else {
      // one transaction per batch: a bad row rolls back its whole batch, never half of one
      await prisma.$transaction(chunk.map((rec) => model(prisma).upsert({ where: uniqueKey(rec), create: rec, update: rec })));
      written += chunk.length;
    }
    console.log(`  written ${Math.min(i + BATCH_SIZE, records.length)}/${records.length}`);
  }
  if (RESYNC_SEQUENCE_SQL) await prisma.$queryRawUnsafe(RESYNC_SEQUENCE_SQL); // static SQL from the constant above
  return written;
}

// ───────────────────────────── Main ─────────────────────────────

async function main() {
  const { values } = parseArgs({
    options: {
      file: { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
      'skip-invalid': { type: 'boolean', default: false },
      'insert-only': { type: 'boolean', default: false },
    },
  });
  const file = path.resolve(values.file ?? DEFAULT_FILE);

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file);
  const lookups = readLookups(wb);
  const rawRows = readRows(wb);
  console.log(`Read ${rawRows.length} data rows from "${SHEET}" in ${path.basename(file)}`);

  const valid: ParsedItem[] = [];
  const problems: string[] = [];
  const firstRowOfId = new Map<number, number>();
  for (const raw of rawRows) {
    const { item, errors } = parseRow(raw, lookups);
    if (item) {
      const first = firstRowOfId.get(item.questionId);
      if (first !== undefined) errors.push(`question_id: ${item.questionId} already used on row ${first}`);
      else firstRowOfId.set(item.questionId, raw.rowNumber);
    }
    if (errors.length) problems.push(`  row ${raw.rowNumber} (question_id ${text(raw.fields.questionId[0]) ?? '?'}): ${errors.join('; ')}`);
    else valid.push(item!);
  }

  const byType = new Map<number, number>();
  valid.forEach((v) => byType.set(v.questionTypeId, (byType.get(v.questionTypeId) ?? 0) + 1));
  console.log(`Valid: ${valid.length}   Invalid: ${problems.length}`);
  console.log(`Valid by question_type_id: ${[...byType].sort().map(([t, n]) => `${t}=${n}`).join('  ')}`);
  if (problems.length) console.log(`Problems:\n${problems.join('\n')}`);

  if (problems.length && !values['skip-invalid']) {
    console.log('\nNothing written. Fix the rows above in the sheet, or re-run with --skip-invalid.');
    process.exitCode = 1;
    return;
  }
  if (values['dry-run']) {
    console.log(`\nDry run: would write ${valid.length} rows. No database connection was made.`);
    return;
  }

  // Loaded only now so --dry-run works without a generated Prisma client.
  const { PrismaClient } = await import('@prisma/client');
  const prisma = new PrismaClient();
  try {
    const n = await writeAll(prisma, valid, values['insert-only'] ?? false);
    console.log(`\nDone. ${values['insert-only'] ? 'Inserted' : 'Upserted'} ${n} rows.${problems.length ? ` Skipped ${problems.length} invalid rows.` : ''}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
