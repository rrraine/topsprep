import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { isCodeBlankItem } from '@topsprep/types';
import { parsePracticalQuestionFile } from './practical-questions.util.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const entries = parsePracticalQuestionFile(
  JSON.parse(readFileSync(resolve(HERE, '../seed-data/code-blank-questions.json'), 'utf8')),
);

interface TaxonomyNode {
  sections?: { subsections: { topics: unknown[] }[] }[];
}
/** Every `Topic.code` the seed creates (`d.s.ss.t`, 1-based array positions — see `seed.ts`). */
const topicCodes = new Set(
  (
    JSON.parse(readFileSync(resolve(HERE, 'syllabus-taxonomy.json'), 'utf8')) as TaxonomyNode[]
  ).flatMap((domain, d) =>
    (domain.sections ?? []).flatMap((section, s) =>
      section.subsections.flatMap((subsection, ss) =>
        subsection.topics.map((_, t) => `${d + 1}.${s + 1}.${ss + 1}.${t + 1}`),
      ),
    ),
  ),
);

describe('code-blank-questions.json', () => {
  it('is all fill-in-the-blank CODE items that pass the import parser', () => {
    expect(entries.length).toBeGreaterThanOrEqual(10);
    for (const entry of entries) {
      expect(entry.practicalKind).toBe('CODE');
      expect(isCodeBlankItem(entry.practicalKind, entry.blankAnswers)).toBe(true);
      expect(entry.explanation).toBeTruthy();
    }
  });

  it('marks each blank exactly once in the code, in order, one per answer', () => {
    for (const entry of entries) {
      const markers = [...(entry.context ?? '').matchAll(/__\(([A-Z])\)__/g)].map((m) => m[1]);
      const letters = entry.blankAnswers!.map((_, index) => String.fromCharCode(65 + index));
      expect(markers).toEqual(letters);
    }
  });

  it('refers to real syllabus topics by code', () => {
    for (const entry of entries) expect(topicCodes.has(entry.topicCode!)).toBe(true);
  });

  it('has unique question texts', () => {
    expect(new Set(entries.map((entry) => entry.question)).size).toBe(entries.length);
  });
});
