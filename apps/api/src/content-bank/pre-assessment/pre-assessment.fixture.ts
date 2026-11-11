import { PRE_ASSESSMENT_DOMAINS, type PreAssessmentFile } from './pre-assessment.schema.js';

const DIFFICULTY_PATTERN = [
  ['easy', 3],
  ['medium', 5],
  ['medium', 5],
  ['medium', 5],
  ['hard', 7],
] as const;

/**
 * @description A valid 20-item question file for tests: 5 per domain, 3/5/5/5/7 points, every
 * answer at index 1, every item approved. Returns a fresh object each call, safe to mutate.
 */
export function buildPreAssessmentFixture(): PreAssessmentFile {
  return {
    meta: {
      name: 'Fixture',
      version: 1,
      totalPoints: 100,
      pointsPerModule: 25,
      difficultyPoints: { easy: 3, medium: 5, hard: 7 },
      modules: {
        M1: 'Software Development',
        M2: 'Data Management',
        M3: 'System Architecture and Information Security',
        M4: 'IT Business',
      },
      rules: [],
    },
    items: PRE_ASSESSMENT_DOMAINS.flatMap((domain) =>
      DIFFICULTY_PATTERN.map(([difficulty, points], index) => ({
        id: `dx-t-${domain.toLowerCase()}-${index + 1}`,
        slot: `${domain}-${index + 1}`,
        module: domain,
        subtopic: 'Fixture',
        topicName: 'Fixture Topic',
        difficulty,
        cognitive: 'remember',
        format: 'text',
        stem: `Fixture question ${domain}-${index + 1}`,
        options: ['Alpha', 'Bravo', 'Charlie', 'Delta'],
        correctIndex: 1,
        points,
        explanation: 'Fixture explanation.',
        code: null,
        diagram: null,
        form: 'A',
        reviewStatus: 'approved' as const,
        source: 'ai_drafted',
        isDiagnostic: true,
        version: 1,
      })),
    ),
  };
}
