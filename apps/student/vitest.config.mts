import { defineConfig } from 'vitest/config';

// Pure-logic unit tests only (e.g. lib/library-filter.ts) — no React/DOM environment configured
// yet. Mirrors apps/api/vitest.config.ts's minimal shape.
export default defineConfig({
  test: {
    globals: true,
    root: './',
    include: ['**/*.spec.ts'],
  },
});
