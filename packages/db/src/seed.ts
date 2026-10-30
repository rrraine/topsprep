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

// Real TOPCIT Domain/Section/Subsection/Topic/Subtopic names and codes (Domain renamed from
// Area), extracted from docs/question_bank/TOPSPREP_Question_Bank.xlsx (4 Domains, 24 Sections,
// 62 Subsections, 391 Topics, 1370 Subtopics — one row with a corrupted Domain cell was dropped
// during extraction).
// `referenceUrl` is still a deliberate placeholder (design rule #4 forbids reproducing syllabus
// excerpts, and no real official per-topic URL exists yet) — replace once available, via
// `prisma migrate` + a data migration, not a silent edit here. Deliberately NOT seeding
// PracticeItem/ItemDraft rows here — importing the question bank's actual items is a separate,
// deferred step.
interface TaxonomySubtopic {
  code: string;
  name: string;
}
interface TaxonomyTopic {
  code: string;
  name: string;
  subtopics: TaxonomySubtopic[];
}
interface TaxonomySubsection {
  code: string;
  name: string;
  topics: TaxonomyTopic[];
}
interface TaxonomySection {
  code: string;
  name: string;
  subsections: TaxonomySubsection[];
}
interface TaxonomyDomain {
  code: string;
  name: string;
  domainCode: 'TECHNOLOGY' | 'BUSINESS_STRATEGY';
  sections: TaxonomySection[];
}

const SYLLABUS_TAXONOMY = syllabusTaxonomy as TaxonomyDomain[];
const PLACEHOLDER_REFERENCE_URL = 'https://example.com/topcit-syllabus-placeholder';

/**
 * Seeds the two competency domains (DATA-MODEL.md Part 4), the full real Area → Section →
 * Subsection → Topic → Subtopic taxonomy, and the singleton `DescriptionGradingConfig` row.
 * Idempotent via upsert so re-running is safe. Upserts fan out with `Promise.all` once a parent
 * row exists — safe because siblings share a resolved parent id, never each other.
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

  for (const [domainIndex, domainData] of SYLLABUS_TAXONOMY.entries()) {
    const domain = await prisma.domain.upsert({
      where: { code: domainData.code },
      update: { name: domainData.name },
      create: {
        code: domainData.code,
        name: domainData.name,
        displayOrder: domainIndex + 1,
        competencyDomain: { connect: { code: domainData.domainCode } },
      },
    });

    await Promise.all(
      domainData.sections.map(async (sectionData, sectionIndex) => {
        const section = await prisma.section.upsert({
          where: { code: sectionData.code },
          update: { name: sectionData.name },
          create: {
            code: sectionData.code,
            name: sectionData.name,
            displayOrder: sectionIndex + 1,
            domain: { connect: { id: domain.id } },
          },
        });

        await Promise.all(
          sectionData.subsections.map(async (subsectionData, subsectionIndex) => {
            const subsection = await prisma.subsection.upsert({
              where: { code: subsectionData.code },
              update: { name: subsectionData.name },
              create: {
                code: subsectionData.code,
                name: subsectionData.name,
                displayOrder: subsectionIndex + 1,
                section: { connect: { id: section.id } },
              },
            });

            await Promise.all(
              subsectionData.topics.map(async (topicData, topicIndex) => {
                const topic = await prisma.topic.upsert({
                  where: { code: topicData.code },
                  update: { name: topicData.name },
                  create: {
                    code: topicData.code,
                    name: topicData.name,
                    referenceUrl: PLACEHOLDER_REFERENCE_URL,
                    displayOrder: topicIndex + 1,
                    subsection: { connect: { id: subsection.id } },
                  },
                });

                await Promise.all(
                  topicData.subtopics.map((subtopicData, subtopicIndex) =>
                    prisma.subtopic.upsert({
                      where: { code: subtopicData.code },
                      update: { name: subtopicData.name },
                      create: {
                        code: subtopicData.code,
                        name: subtopicData.name,
                        displayOrder: subtopicIndex + 1,
                        topic: { connect: { id: topic.id } },
                      },
                    }),
                  ),
                );
              }),
            );
          }),
        );
      }),
    );
  }

  // The static rubric an admin picks a leniency level from when authoring a DESCRIPTIVE/
  // CRITICAL_THINKING item — not admin-editable per question (see schema.prisma's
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
