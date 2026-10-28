import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Resolves tsconfig.json path aliases — built into Vite now, no plugin needed.
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
  },
});
