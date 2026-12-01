import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parsePracticalQuestionFile } from './practical-questions.util.js';

const FILE = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../seed-data/extra-playground-questions.json',
);
const raw = readFileSync(FILE, 'utf8');
const entries = parsePracticalQuestionFile(JSON.parse(raw));

/** The ids of all cells, and the source/target ids of every edge, in a draw.io model. */
function parseModel(xml: string): { ids: string[]; edges: { source: string; target: string }[] } {
  const ids: string[] = [];
  const edges: { source: string; target: string }[] = [];
  for (const match of xml.matchAll(/<mxCell\b[^>]*>/g)) {
    const tag = match[0];
    const id = /\bid="([^"]*)"/.exec(tag)?.[1] ?? '';
    ids.push(id);
    if (tag.includes('edge="1"')) {
      edges.push({
        source: /\bsource="([^"]*)"/.exec(tag)?.[1] ?? '',
        target: /\btarget="([^"]*)"/.exec(tag)?.[1] ?? '',
      });
    }
  }
  return { ids, edges };
}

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

describe('extra-playground-questions.json', () => {
  it('passes the import parser', () => {
    expect(entries.length).toBeGreaterThan(0);
  });

  it('tops every diagram kind up with the planned number of questions', () => {
    const counts: Record<string, number> = {};
    for (const entry of entries)
      counts[entry.practicalKind] = (counts[entry.practicalKind] ?? 0) + 1;
    expect(counts).toEqual({
      USE_CASE: 5,
      CLASS: 4,
      SEQUENCE: 6,
      ACTIVITY: 7,
      STATE: 7,
      ERD: 10,
      FLOWCHART: 10,
      OTHER_DIAGRAM: 10,
    });
  });

  it('has no coding questions and no placeholders', () => {
    expect(entries.some((entry) => entry.practicalKind === 'CODE')).toBe(false);
    expect(raw).not.toMatch(/LOCAL TEST|TODO|lorem/i);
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

  it('mixes critical-thinking score tiers within every kind that has several questions', () => {
    for (const kind of new Set(entries.map((entry) => entry.practicalKind))) {
      const tiers = new Set(
        entries
          .filter((entry) => entry.practicalKind === kind)
          .map((entry) => entry.criticalThinkingScore),
      );
      expect(tiers.size, kind).toBeGreaterThan(1);
    }
  });

  it('has a well-formed model diagram in every entry: unique ids, edges that point at real cells', () => {
    for (const entry of entries) {
      const xml = entry.modelDiagramXml ?? '';
      expect(xml.startsWith('<mxGraphModel')).toBe(true);
      expect(xml.endsWith('</mxGraphModel>')).toBe(true);
      expect(xml.length).toBeLessThan(90_000);
      expect(labelledVertices(xml)).toBeGreaterThanOrEqual(2);
      const { ids, edges } = parseModel(xml);
      expect(new Set(ids).size, entry.question.slice(0, 50)).toBe(ids.length);
      expect(edges.length).toBeGreaterThan(0);
      for (const edge of edges) {
        expect(ids).toContain(edge.source);
        expect(ids).toContain(edge.target);
      }
    }
  });

  it('says in the question how many numbered messages a sequence diagram has, and gets it right', () => {
    for (const entry of entries.filter((item) => item.practicalKind === 'SEQUENCE')) {
      const stated = /and the (\d+) numbered messages/.exec(entry.question)?.[1];
      expect(stated, entry.question.slice(0, 50)).toBeDefined();
      const messages = parseModel(entry.modelDiagramXml ?? '').edges.length;
      expect(messages).toBe(Number(stated));
    }
  });
});
