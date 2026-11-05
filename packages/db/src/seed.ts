import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { PrismaClient, PrismaPg } from './index.js';
import syllabusTaxonomy from './syllabus-taxonomy.json' with { type: 'json' };

// See prisma.config.ts — the monorepo root .env is the single source of truth. Note the extra
// '../' versus prisma.config.ts: this file lives one directory deeper, under src/.
const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, '../../../.env'), quiet: true });

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL }),
});

// Real TOPCIT Domain/Section/Subsection/Topic names, extracted from
// docs/question_bank/Pebble_Question_Bank_Partial.xlsx's Domain/Section/Subsection/Topic tabs (4
// Domains, 16 Sections, 40 Subsections, 109 Topics — see CLOSED_DECISIONS.md DATABASE, 2026-11-04:
// the previous 24/62/391 tree, sourced from a now-gone `TOPSPREP_Question_Bank.xlsx`, had its
// `sections` array internally scrambled relative to the TOPCIT numbering embedded in its own
// text, so it was discarded rather than fixed-and-merged — this spreadsheet, partial as it is, is
// now the sole source of truth, and the tree grows as later batches add more).
//
// `displayOrder` is still gone from this chain's schema, so there's no stable natural key to
// upsert against — this always TRUNCATEs the chain first, then inserts fresh, same as the
// `remove_competency_domain` migration's own reseed step. `code` (`Domain` "M1"-"M4", `Section`
// "1.1", `Subsection` "1.1.1", `Topic` "1.1.1.1") is derived here from each array's 1-based
// position among its siblings — the stored column is the single source of truth everywhere
// else reads it. The JSON's own array order already matches the spreadsheet's authored `code`
// order (verified at generation time), so reordering `syllabus-taxonomy.json` by hand would
// reseed different codes — regenerate it from the spreadsheet instead of hand-editing it.
//
// `description` comes from the spreadsheet where authored (so far: 2 of 16 Sections, 2 of 40
// Subsections) — `PLACEHOLDER_DESCRIPTION` fills the rest until more batches add real text.
interface TaxonomyTopic {
  name: string;
}
interface TaxonomySubsection {
  name: string;
  description?: string | null;
  topics: TaxonomyTopic[];
}
interface TaxonomySection {
  name: string;
  description?: string | null;
  subsections: TaxonomySubsection[];
}
interface TaxonomyDomain {
  name: string;
  sections: TaxonomySection[];
}

const SYLLABUS_TAXONOMY = syllabusTaxonomy as TaxonomyDomain[];
const PLACEHOLDER_DESCRIPTION = 'No description yet.';

/**
 * Seeds the full real Domain → Section → Subsection → Topic taxonomy and the singleton
 * `DescriptionGradingConfig` row. Not idempotent for the taxonomy chain (truncates first) — safe
 * to re-run since nothing with real data (questions/question_drafts/practice_sessions, all empty
 * at seed time) depends on these rows yet.
 */
async function main(): Promise<void> {
  await prisma.$transaction([
    prisma.topic.deleteMany(),
    prisma.subsection.deleteMany(),
    prisma.section.deleteMany(),
    prisma.domain.deleteMany(),
  ]);

  for (const [domainIndex, domainData] of SYLLABUS_TAXONOMY.entries()) {
    const domainCode = `M${domainIndex + 1}`;
    const domain = await prisma.domain.create({
      data: { name: domainData.name, code: domainCode },
    });

    for (const [sectionIndex, sectionData] of domainData.sections.entries()) {
      const sectionCode = `${domainIndex + 1}.${sectionIndex + 1}`;
      const section = await prisma.section.create({
        data: {
          name: sectionData.name,
          description: sectionData.description ?? PLACEHOLDER_DESCRIPTION,
          code: sectionCode,
          domain: { connect: { id: domain.id } },
        },
      });

      for (const [subsectionIndex, subsectionData] of sectionData.subsections.entries()) {
        const subsectionCode = `${sectionCode}.${subsectionIndex + 1}`;
        const subsection = await prisma.subsection.create({
          data: {
            name: subsectionData.name,
            description: subsectionData.description ?? PLACEHOLDER_DESCRIPTION,
            code: subsectionCode,
            section: { connect: { id: section.id } },
          },
        });

        await prisma.topic.createMany({
          data: subsectionData.topics.map((topicData, topicIndex) => ({
            name: topicData.name,
            code: `${subsectionCode}.${topicIndex + 1}`,
            subsectionId: subsection.id,
          })),
        });
      }
    }
  }

  // The static rubric an admin picks a leniency level from when authoring a DESCRIPTIVE/
  // CRITICAL_THINKING question — not admin-editable per question (see schema.prisma's
  // DescriptionGradingConfig doc comment).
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
