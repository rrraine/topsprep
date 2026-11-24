import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parsePracticalQuestionFile } from './practical-questions.util.js';

const FILE = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../seed-data/practical-dev-questions.json',
);
const raw = readFileSync(FILE, 'utf8');
const entries = parsePracticalQuestionFile(JSON.parse(raw));

/** Number of vertex cells that carry a non-empty `value` label. */
function labelledVertices(xml: string): number {
  let count = 0;
  for (const match of xml.matchAll(/<mxCell\b[^>]*>/g)) {
    const tag = match[0];
    if (!tag.includes('vertex="1"')) continue;
    const value = /\bvalue="([^"]*)"/.exec(tag)?.[1] ?? '';
    if (value.trim().length > 0) count += 1;
  }
  return count;
}

describe('practical-dev-questions.json', () => {
  it('passes the import parser with exactly 10 entries', () => {
    expect(entries).toHaveLength(10);
  });

  it('has the planned mix of diagram kinds', () => {
    const counts: Record<string, number> = {};
    for (const entry of entries)
      counts[entry.practicalKind] = (counts[entry.practicalKind] ?? 0) + 1;
    expect(counts).toEqual({
      USE_CASE: 2,
      CLASS: 2,
      SEQUENCE: 2,
      ACTIVITY: 1,
      STATE: 1,
      ERD: 1,
      FLOWCHART: 1,
    });
  });

  it('has no coding questions and no local-test placeholders', () => {
    expect(entries.some((entry) => entry.practicalKind === 'CODE')).toBe(false);
    expect(raw).not.toContain('[LOCAL TEST]');
  });

  it('refers to topics by code only, so it works in any database', () => {
    for (const entry of entries) {
      expect(entry.topicCode).toMatch(/^\d+(\.\d+){3}$/);
      expect(entry.topicId).toBeUndefined();
    }
  });

  it('has unique question texts', () => {
    expect(new Set(entries.map((entry) => entry.question)).size).toBe(entries.length);
  });

  it('mixes critical-thinking score tiers', () => {
    expect(new Set(entries.map((entry) => entry.criticalThinkingScore)).size).toBeGreaterThan(2);
  });

  it('has a well-formed model diagram with at least 2 labelled shapes in every entry', () => {
    for (const entry of entries) {
      const xml = entry.modelDiagramXml ?? '';
      expect(xml.startsWith('<mxGraphModel')).toBe(true);
      expect(xml.length).toBeLessThan(90_000);
      expect(labelledVertices(xml)).toBeGreaterThanOrEqual(2);
    }
  });
});
