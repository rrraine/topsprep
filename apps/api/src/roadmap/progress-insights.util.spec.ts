import { describe, expect, it } from 'vitest';
import type { SyllabusTopicEntry } from '../content-bank/index.js';
import {
  baselineEstimates,
  buildKnowledgeMap,
  estimatesAsOf,
  subjectPercents,
  type SnapshotPoint,
  type TopicStanding,
} from './progress-insights.util.js';

const topic = (
  id: string,
  areaCode: string,
  sectionCode: string,
  syllabusOrder: number,
): SyllabusTopicEntry => ({
  id,
  name: `Topic ${id}`,
  topicCode: `${sectionCode}.1.${syllabusOrder}`,
  syllabusOrder,
  areaCode,
  areaName: `${areaCode} Area`,
  sectionId: `s-${sectionCode}`,
  sectionName: `Section ${sectionCode}`,
  sectionCode,
  subsectionName: `Subsection of ${sectionCode}`,
  itemCount: 5,
});

const TOPICS = [
  topic('a', 'M1', '1.1', 0),
  topic('b', 'M1', '1.1', 1),
  topic('c', 'M1', '1.2', 2),
  topic('d', 'M3', '3.1', 3),
  topic('x', 'X9', '9.1', 4), // not a TOPCIT subject
];

const snap = (
  topicId: string,
  estimate: number,
  day: number,
  isBaseline = false,
): SnapshotPoint => ({
  topicId,
  estimate,
  isBaseline,
  recordedAt: new Date(Date.UTC(2026, 9, day)),
});

describe('buildKnowledgeMap', () => {
  it('nests subjects → sections → topics and averages only practiced topics', () => {
    const standing = new Map<string, TopicStanding>([
      ['a', { isNext: false, estimate: 0.9, observationCount: 6, changeFromPrevious: null }],
      ['b', { isNext: true, estimate: 0.3, observationCount: 2, changeFromPrevious: null }],
    ]);

    const map = buildKnowledgeMap(TOPICS, standing, 70, new Date('2026-10-10T00:00:00Z'), 3);

    expect(map.areas.map((area) => area.code)).toEqual(['M1', 'M3']);
    const m1 = map.areas[0]!;
    expect(m1).toMatchObject({
      masteryPercent: 60,
      practicedTopicCount: 2,
      topicCount: 3,
      hasNext: true,
      domain: 'Technology',
    });
    expect(
      m1.sections.map((section) => [
        section.code,
        section.name,
        section.masteryPercent,
        section.hasNext,
      ]),
    ).toEqual([
      ['1.1', 'Section 1.1', 60, true],
      ['1.2', 'Section 1.2', null, false],
    ]);
    expect(m1.sections[0]!.topics.map((topic) => [topic.code, topic.isNext])).toEqual([
      ['1.1.1.0', false],
      ['1.1.1.1', true],
    ]);
    expect(map.areas[1]).toMatchObject({ masteryPercent: null, hasNext: false });
    expect(map).toMatchObject({
      targetPercent: 70,
      goalLevel: 3,
      overallPercent: 60,
      practicedTopicCount: 2,
      totalTopicCount: 4,
      lastUpdatedAt: '2026-10-10T00:00:00.000Z',
    });
  });
});

describe('history', () => {
  const snapshots = [
    snap('a', 0.2, 1, true),
    snap('c', 0.4, 1, true),
    snap('a', 0.5, 4),
    snap('d', 0.6, 5),
    snap('a', 0.8, 9),
  ];

  it('reads each topic’s latest estimate as of a cutoff', () => {
    expect(estimatesAsOf(snapshots, new Date(Date.UTC(2026, 9, 5)))).toEqual(
      new Map([
        ['a', 0.5],
        ['c', 0.4],
        ['d', 0.6],
      ]),
    );
  });

  it('uses diagnostic baselines when they exist', () => {
    const baseline = baselineEstimates(snapshots);
    expect(baseline.fromDiagnostic).toBe(true);
    expect(baseline.estimates).toEqual(
      new Map([
        ['a', 0.2],
        ['c', 0.4],
      ]),
    );
    expect(baseline.capturedAt).toEqual(new Date(Date.UTC(2026, 9, 1)));
  });

  it('falls back to each topic’s first snapshot without a diagnostic', () => {
    const baseline = baselineEstimates(snapshots.filter((point) => !point.isBaseline));
    expect(baseline.fromDiagnostic).toBe(false);
    expect(baseline.estimates.get('a')).toBe(0.5);
  });

  it('averages a profile per subject, null where nothing is known', () => {
    const percents = subjectPercents(
      TOPICS,
      estimatesAsOf(snapshots, new Date(Date.UTC(2026, 9, 5))),
    );
    expect(percents.get('M1')).toBe(45); // (50 + 40) / 2
    expect(percents.get('M3')).toBe(60);
    expect(percents.get('M2')).toBeNull();
  });
});
