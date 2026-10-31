import type { TopicSummary } from '../content-bank/index.js';
import { toContentDistribution } from './content-distribution.util.js';

function topic(id: string, sectionName: string, name: string, itemCount: number): TopicSummary {
  return { id, name, sectionName, itemCount };
}

describe('toContentDistribution', () => {
  it('appends the parent section name to topic names that repeat, keeping each row unique', () => {
    const rows = toContentDistribution([
      topic('t1', 'Requirements Engineering', 'Requirements Management', 3),
      topic('t2', 'Business Analysis', 'Requirements Management', 2),
      topic('t3', 'Database Design', 'Database Design', 5),
    ]);

    expect(rows).toEqual([
      { id: 't1', topic: 'Requirements Management (Requirements Engineering)', count: 3 },
      { id: 't2', topic: 'Requirements Management (Business Analysis)', count: 2 },
      { id: 't3', topic: 'Database Design', count: 5 },
    ]);
    expect(new Set(rows.map((row) => row.id)).size).toBe(rows.length);
  });

  it('drops topics without published items', () => {
    const rows = toContentDistribution([
      topic('t1', 'Databases', 'Database Design', 0),
      topic('t2', 'Databases', 'SQL', 4),
    ]);

    expect(rows).toEqual([{ id: 't2', topic: 'SQL', count: 4 }]);
  });

  it('still labels a repeated name with its section when its twin has no items', () => {
    const rows = toContentDistribution([
      topic('t1', 'Information Security', 'Key Management', 1),
      topic('t2', 'Cryptography', 'Key Management', 0),
    ]);

    expect(rows).toEqual([{ id: 't1', topic: 'Key Management (Information Security)', count: 1 }]);
  });
});
