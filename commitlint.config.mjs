// Enforces the project's commit format (docs/CONVENTIONS.md §5):
//   [MODULE] <type>: <Sentence case description>
// e.g. [ROADMAP] feat: Re-rank topics after mock exam submission
//
// MODULE is intentionally not a closed enum here: CONVENTIONS.md lists the current
// Shared Services modules (AUTH, CONTENT-BANK, PROGRESS-SYNC, ROADMAP, AI-GATEWAY,
// EXECUTION, REVIEW-QUEUE, ADMIN, SETUP) as examples, not an exhaustive list — apps/student,
// packages/ui, packages/types, and future apps/api and packages/db all need their own tags
// too. Enforcing the *shape* (upper-case, hyphenated) catches typos without hard-coding a
// list that would need editing every time a new module lands.
export default {
  parserPreset: {
    parserOpts: {
      headerPattern: /^\[([A-Z][A-Z0-9-]*)\] (\w+): (.+)$/,
      headerCorrespondence: ['scope', 'type', 'subject'],
    },
  },
  rules: {
    'type-empty': [2, 'never'],
    'type-case': [2, 'always', 'lower-case'],
    'type-enum': [
      2,
      'always',
      ['feat', 'fix', 'chore', 'docs', 'refactor', 'test', 'style', 'perf', 'build', 'ci'],
    ],
    'scope-empty': [2, 'never'],
    'scope-case': [2, 'always', 'upper-case'],
    'subject-empty': [2, 'never'],
    'subject-case': [2, 'always', 'sentence-case'],
    'subject-full-stop': [2, 'never', '.'],
    'header-max-length': [2, 'always', 100],
  },
};
