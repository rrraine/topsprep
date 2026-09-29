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
 * Seeds the two competency domains (DATA-MODEL.md Part 4) and the singleton
 * `DescriptionGradingConfig` row. Idempotent via upsert so re-running is safe. Syllabus topics are
 * intentionally not seeded here — the authoritative TOPCIT topic list isn't in the repo yet.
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

  // The static rubric an admin picks a leniency level from when authoring a DESCRIPTION item —
  // not admin-editable per question (see schema.prisma's DescriptionGradingConfig doc comment).
  await prisma.descriptionGradingConfig.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      bands: {
        lenient: [
          { level: 5, min: 90, max: 100 },
          { level: 4, min: 75, max: 89 },
          { level: 3, min: 50, max: 74 },
          { level: 2, min: 25, max: 49 },
          { level: 1, min: 0, max: 24 },
        ],
        standard: [
          { level: 5, min: 100, max: 100 },
          { level: 4, min: 85, max: 89 },
          { level: 3, min: 65, max: 84 },
          { level: 2, min: 50, max: 74 },
          { level: 1, min: 0, max: 49 },
        ],
        strict: [
          { level: 5, min: 100, max: 100 },
          { level: 4, min: 90, max: 99 },
          { level: 3, min: 75, max: 89 },
          { level: 2, min: 50, max: 74 },
          { level: 1, min: 0, max: 49 },
        ],
      },
    },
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
