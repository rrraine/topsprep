import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildPreAssessmentFixture } from './pre-assessment.fixture.js';
import { PreAssessmentFileError, validatePreAssessmentFile } from './pre-assessment.schema.js';

function problemsOf(raw: unknown): string[] {
  try {
    validatePreAssessmentFile(raw);
    return [];
  } catch (error) {
    if (error instanceof PreAssessmentFileError) return error.problems;
    throw error;
  }
}

describe('validatePreAssessmentFile', () => {
  it("accepts the team's real question file", () => {
    const path = fileURLToPath(new URL('./pre-assessment.json', import.meta.url));
    const raw: unknown = JSON.parse(readFileSync(path, 'utf8'));

    expect(problemsOf(raw)).toEqual([]);
  });

  it('accepts the fixture', () => {
    expect(problemsOf(buildPreAssessmentFixture())).toEqual([]);
  });

  it('rejects a file without 20 items', () => {
    const file = buildPreAssessmentFixture();
    file.items.pop();

    expect(problemsOf(file)).toEqual(
      expect.arrayContaining([
        'items must contain exactly 20 questions (found 19)',
        'M4 must have exactly 5 questions (found 4)',
      ]),
    );
  });

  it('rejects a duplicate id', () => {
    const file = buildPreAssessmentFixture();
    file.items[1]!.id = file.items[0]!.id;

    expect(problemsOf(file)).toContain(`${file.items[0]!.id}: duplicate id`);
  });

  it('rejects an unknown module', () => {
    const file = buildPreAssessmentFixture();
    (file.items[0] as { module: string }).module = 'M9';

    expect(problemsOf(file)).toContain('dx-t-m1-1: module must be one of M1, M2, M3, M4');
  });

  it('rejects points that do not match the difficulty', () => {
    const file = buildPreAssessmentFixture();
    file.items[0]!.points = 4;

    expect(problemsOf(file)).toEqual(
      expect.arrayContaining([
        'dx-t-m1-1: points (4) must equal meta.difficultyPoints.easy (3)',
        'M1 points must add up to meta.pointsPerModule (25); found 26',
        'all points must add up to meta.totalPoints (100); found 101',
      ]),
    );
  });

  it('rejects a correctIndex outside the options', () => {
    const file = buildPreAssessmentFixture();
    file.items[0]!.correctIndex = 4;

    expect(problemsOf(file)).toContain('dx-t-m1-1: correctIndex must point at one of its options');
  });

  it('rejects a malformed code block and diagram', () => {
    const file = buildPreAssessmentFixture();
    (file.items[0] as { code: unknown }).code = { language: 'java' };
    (file.items[1] as { diagram: unknown }).diagram = { type: 'plantuml', source: 'x' };

    expect(problemsOf(file)).toEqual(
      expect.arrayContaining([
        'dx-t-m1-1: code must be null or { language, text } with non-empty strings',
        'dx-t-m1-2: diagram must be null or { type: "mermaid", source } with a non-empty source',
      ]),
    );
  });

  it('rejects an unknown review status and mixed forms', () => {
    const file = buildPreAssessmentFixture();
    (file.items[0] as { reviewStatus: string }).reviewStatus = 'draft';
    file.items[1]!.form = 'B';

    expect(problemsOf(file)).toEqual(
      expect.arrayContaining([
        'dx-t-m1-1: reviewStatus must be pending_review or approved',
        'every item must have the same form (found A, B)',
      ]),
    );
  });

  it('rejects a non-object file', () => {
    expect(problemsOf('nope')).toEqual(['the file must be a JSON object']);
  });
});
