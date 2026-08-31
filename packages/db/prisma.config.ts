import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';

// packages/db has no .env of its own — the monorepo root .env is the single source of truth
// (see .env.example). pnpm/turbo always run this file with packages/db as cwd, so the path is
// resolved from this file's own location rather than process.cwd().
const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, '../../.env'), quiet: true });

export default defineConfig({
  schema: 'schema.prisma',
  migrations: {
    path: 'migrations',
    seed: 'tsx src/seed.ts',
  },
  datasource: {
    url: process.env.DIRECT_URL,
  },
});
