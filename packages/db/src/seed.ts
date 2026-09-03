import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { PrismaClient, PrismaPg } from './index.js';

// See prisma.config.ts — the monorepo root .env is the single source of truth. Note the extra
// '../' versus prisma.config.ts: this file lives one directory deeper, under src/.
const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, '../../../.env'), quiet: true });

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL }),
});

/**
 * Seeds the two competency domains only (DATA-MODEL.md Part 4). Idempotent via
 * upsert on `code` so re-running is safe. Syllabus topics are intentionally not
 * seeded here — the authoritative TOPCIT topic list isn't in the repo yet.
 */
async function main(): Promise<void> {
  await prisma.competencyDomain.upsert({
    where: { code: 'TECHNOLOGY' },
    update: {},
    create: { code: 'TECHNOLOGY', name: 'Technology', displayOrder: 1 },
  });

  await prisma.competencyDomain.upsert({
    where: { code: 'BUSINESS_STRATEGY' },
    update: {},
    create: { code: 'BUSINESS_STRATEGY', name: 'Business/Strategy', displayOrder: 2 },
  });
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
