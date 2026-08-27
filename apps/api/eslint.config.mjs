import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import importX from 'eslint-plugin-import-x';
import globals from 'globals';

// Module boundary enforcement (see docs/CONVENTIONS.md §3, rule 9-style isolation for
// Shared Services): a module's internals are only reachable from other modules through
// its public barrel (`<module>/index.ts`). NestJS's own DI encapsulation (providers not
// listed in a module's `exports` array are already uninjectable elsewhere) is the primary
// enforcement; this rule is the backstop that also blocks a raw relative import bypassing
// DI entirely. Zones are enumerated explicitly (not a `!(mod)` negated glob) so a module
// importing its own internal files is never accidentally blocked.
const MODULES = ['auth', 'student', 'admin', 'content-bank', 'progress-sync', 'roadmap'];

// `target`/`from` are deliberately plain directory paths, not globs: the rule matches
// globs via Minimatch against the OS-specific absolute path string (fragile on Windows),
// whereas plain paths use Node's own path.resolve/relative prefix-containment — more
// robust, and it lets `except` be a simple relative path instead of needing to be a glob
// itself (the rule requires except-as-glob whenever `from` is a glob).
const moduleBoundaryZones = MODULES.flatMap((fromMod) =>
  MODULES.filter((m) => m !== fromMod).map((targetMod) => ({
    target: `./src/${targetMod}`,
    from: `./src/${fromMod}`,
    except: ['./index.ts'],
    message: `Deep import into '${fromMod}' internals is not allowed from '${targetMod}' — import only from './${fromMod}' (its public barrel). If what you need isn't exported yet, add it to ${fromMod}/index.ts and that module's 'exports' array.`,
  })),
);

export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**'] },
  {
    files: ['src/**/*.ts', 'test/**/*.ts'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    plugins: { 'import-x': importX },
    languageOptions: {
      globals: globals.node,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    settings: {
      'import-x/resolver': {
        typescript: true,
      },
    },
    rules: {
      'no-console': ['error', { allow: ['warn', 'error'] }],
      // basePath is explicit, not left to default to process.cwd(): Husky's pre-commit
      // hook runs `npx lint-staged` from the repo root, which invokes `eslint --fix
      // <file>` with cwd = repo root, not apps/api — without this, the zone paths above
      // would silently resolve against the wrong directory during a real commit.
      'import-x/no-restricted-paths': [
        'error',
        { zones: moduleBoundaryZones, basePath: import.meta.dirname },
      ],
    },
  },
);
