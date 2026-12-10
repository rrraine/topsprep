import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { isDiagramKind } from '@topsprep/types';
import { PrismaClient, PrismaPg, QuestionType, ReviewStatus } from './index.js';
import { parsePracticalQuestionFile } from './practical-questions.util.js';

// See seed.ts — the monorepo root .env is the single source of truth.
const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, '../../../.env'), quiet: true });

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL }),
});

/**
 * Bulk-creates Practical Playground questions from a JSON file (usage:
 * `import-practical-questions.ts <file.json>`). Writes the same rows the admin's createItem
 * does, but ALWAYS as a `DRAFT` with a `QuestionDraft` marker — never a `QuestionItem`, so
 * nothing is published without going through the review queue.
 *
 * Each entry names its topic by EITHER `topicId` (a per-database UUID) OR `topicCode` (the stable
 * `Topic.code`, e.g. `1.1.1.2`, same in every database seeded from the taxonomy).
 *
 * Usage — load the 10 ready-made dev questions into the dev database (DIRECT_URL/DATABASE_URL of
 * dev in the root .env or the shell):
 *   pnpm import:practical-questions packages/db/seed-data/practical-dev-questions.json
 * The rows land as DRAFTs; approve them in Admin > Review queue with a second admin account
 * (authors cannot approve their own items; imported drafts have no author of their own).
 */
async function main(): Promise<void> {
  const file = process.argv[2];
  if (!file) throw new Error('Usage: import-practical-questions.ts <file.json>');

  const entries = parsePracticalQuestionFile(JSON.parse(readFileSync(resolve(file), 'utf8')));

  // Resolve every topic (by id or by stable code) up front so a bad reference aborts before
  // anything is written.
  interface ResolvedTopic {
    topicId: string;
    domainId: number;
  }
  const topicCache = new Map<string, ResolvedTopic | null>();
  const resolvedEntries: { entry: (typeof entries)[number]; topic: ResolvedTopic }[] = [];
  for (const [index, entry] of entries.entries()) {
    const byCode = entry.topicCode !== undefined;
    const kindLabel = byCode ? 'code' : 'id';
    const ref = (byCode ? entry.topicCode : entry.topicId) as string;
    const cacheKey = `${kindLabel}:${ref}`;
    if (!topicCache.has(cacheKey)) {
      const row = await prisma.topic.findUnique({
        where: byCode ? { code: ref } : { id: ref },
        include: { subsection: { select: { section: { select: { domainId: true } } } } },
      });
      topicCache.set(
        cacheKey,
        row ? { topicId: row.id, domainId: row.subsection.section.domainId } : null,
      );
    }
    const topic = topicCache.get(cacheKey);
    if (!topic) throw new Error(`entry ${index + 1}: no topic with ${kindLabel} ${ref}`);
    resolvedEntries.push({ entry, topic });
  }

  // Idempotent: skip an entry whose question text + topic already exist (in the DB, or earlier in
  // this same file), so re-running the same file never duplicates.
  const toCreate: typeof resolvedEntries = [];
  let skipped = 0;
  const seen = new Set<string>();
  for (const resolved of resolvedEntries) {
    const key = JSON.stringify([resolved.topic.topicId, resolved.entry.question]);
    const exists =
      seen.has(key) ||
      (await prisma.question.findFirst({
        where: { topicId: resolved.topic.topicId, questionText: resolved.entry.question },
        select: { id: true },
      })) !== null;
    seen.add(key);
    if (exists) skipped += 1;
    else toCreate.push(resolved);
  }

  // One transaction: a failure part-way leaves nothing behind.
  const created = await prisma.$transaction(
    toCreate.map(({ entry, topic }) =>
      prisma.question.create({
        data: {
          domainId: topic.domainId,
          topicId: topic.topicId,
          type: QuestionType.CRITICAL_THINKING,
          questionText: entry.question,
          aiExplanationText: entry.explanation ?? '',
          criticalThinkingScore: entry.criticalThinkingScore,
          practicalKind: entry.practicalKind,
          modelAnswer: {
            create: isDiagramKind(entry.practicalKind)
              ? { modelText: [], modelDiagramXml: entry.modelDiagramXml! }
              : { modelText: entry.blankAnswers ?? [entry.modelCode!] },
          },
          ...(entry.context
            ? {
                contextBlock: {
                  create: { contextType: 'TEXTCODE' as const, contextTextcode: entry.context },
                },
              }
            : {}),
          questionDraft: { create: { status: ReviewStatus.DRAFT } },
        },
        select: { id: true },
      }),
    ),
  );
  for (const row of created) console.warn(`Created draft ${row.id}`);
  console.warn(
    `Imported ${created.length} draft question(s), skipped ${skipped} already present. Review them in the review queue.`,
  );
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
