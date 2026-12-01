import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parsePracticalQuestionFile } from '../src/practical-questions.util.js';
import { dataSpecs } from './extra-playground/data-specs.js';
import { flowSpecs } from './extra-playground/flow-specs.js';
import { problems, umlSpecs, type Spec } from './extra-playground/uml-specs.js';

/**
 * Builds extra-playground-questions.json: 59 ORIGINAL Practical Playground diagram questions that
 * top every diagram kind up to at least 10 published questions (USE_CASE, CLASS, SEQUENCE,
 * ACTIVITY, STATE, ERD, FLOWCHART, OTHER_DIAGRAM), each with a model diagram. They are authored
 * from scratch against the official syllabus topics — no real exam items.
 *
 * Run: pnpm --filter @topsprep/db exec tsx seed-data/build-extra-playground-questions.ts
 * Load: pnpm import:practical-questions packages/db/seed-data/extra-playground-questions.json
 * The import writes DRAFTS only; approve them in Admin > Review queue before they appear.
 */
const entries: Spec[] = [...umlSpecs, ...flowSpecs, ...dataSpecs];

const counts: Record<string, number> = {};
for (const entry of entries) counts[entry.practicalKind] = (counts[entry.practicalKind] ?? 0) + 1;

const errors = [...problems];
const texts = new Set<string>();
for (const entry of entries) {
  if (texts.has(entry.question))
    errors.push(`duplicate question text: ${entry.question.slice(0, 60)}`);
  texts.add(entry.question);
  if (entry.modelDiagramXml.length >= 90_000)
    errors.push(`model too large: ${entry.question.slice(0, 60)}`);
}
try {
  parsePracticalQuestionFile(entries);
} catch (error) {
  errors.push(`import parser: ${(error as Error).message}`);
}

if (errors.length > 0) {
  for (const message of errors) console.error(message);
  console.error(`${errors.length} problem(s). Nothing was written.`);
  process.exitCode = 1;
} else {
  const outPath = resolve(
    dirname(fileURLToPath(import.meta.url)),
    'extra-playground-questions.json',
  );
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, `${JSON.stringify(entries, null, 2)}\n`, 'utf8');
  console.warn(`Wrote ${entries.length} questions to ${outPath}`);
  console.warn(JSON.stringify(counts));
}
