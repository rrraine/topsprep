import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import {
  countSubQuestionParts,
  guessDiagramKind,
  parseSubQuestionPartKinds,
  type PracticalKindValue,
} from '@topsprep/types';
import { DIAGRAMS, problems } from '../seed-data/drawn-subquestions/diagrams.js';
import { PrismaClient, PrismaPg, QuestionType } from './index.js';
import { findDrawnSubQuestionCandidates } from './practical-questions.util.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, '../../../.env'), quiet: true });

/** Statement rewordings: a part that says "Draw (describe) …" is a drawing request, so the
 *  "(describe)" is dropped. */
const REWORD: Record<string, [string, string]> = {
  '5a609848:3': ['Draw (describe) an object diagram', 'Draw an object diagram'],
  '9624df68:2': [
    'Draw (describe) the updated component diagram',
    'Draw the updated component diagram',
  ],
};

/** A sub-question that asks for a drawing AND words becomes two: one drawn, one written, each
 *  worth half of the original points. */
interface Split {
  kind: PracticalKindValue;
  drawn: string;
  written: string;
  writtenModel: string;
}
const SPLIT: Record<string, Split> = {
  'c6e9b09b:2': {
    kind: 'CLASS',
    drawn: 'Propose and draw a better class diagram. (10 pts)',
    written: 'Discuss when a simple attribute would be enough. (10 pts)',
    writtenModel:
      'An attribute `roomType` is enough only if the types differ in data values and not in structure or behavior.',
  },
  'd7bc8778:2': {
    kind: 'CLASS',
    drawn: 'Draw the class diagram of your preferred design. (15 pts)',
    written: 'Justify your preferred design. (15 pts)',
    writtenModel:
      "The design supports role changes without changing the user's identity (Role object pattern), and a person who is both driver and passenger keeps one `User` object instead of duplicated data.",
  },
  '5c02aad2:2': {
    kind: 'OTHER_DIAGRAM',
    drawn: 'Draw the resulting deployment diagram. (10 pts)',
    written: 'Discuss one trade-off of this design. (10 pts)',
    writtenModel:
      'Higher availability and capacity, but added cost, complexity and the need for session management and data consistency.',
  },
};

const apply = process.argv.includes('--apply');
const outIndex = process.argv.indexOf('--out');
const outDir = outIndex > -1 ? process.argv[outIndex + 1] : undefined;

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL }),
});

const labelledShapes = (xml: string): number =>
  [...xml.matchAll(/<mxCell [^>]*value="([^"]+)"[^>]*vertex="1"/g)].length;

interface Plan {
  id: string;
  topic: string;
  questionText: string;
  modelText: string[];
  changes: string[];
}

/** Splits the stored text into the stem and its `///(n)` blocks (header line included). */
function blocks(text: string): { head: string; parts: string[] } {
  const at = text.indexOf('///SUBQUESTIONS');
  const rest = text.slice(at + '///SUBQUESTIONS'.length);
  const parts = rest.split(/(?=\/\/\/\(\d+(?::[A-Z_]+)?\))/).filter((p) => p.trim());
  return { head: text.slice(0, at + '///SUBQUESTIONS'.length), parts };
}

async function main(): Promise<void> {
  const rows = await prisma.question.findMany({
    where: {
      type: { in: [QuestionType.DESCRIPTIVE, QuestionType.CRITICAL_THINKING] },
      practicalKind: null,
      questionText: { contains: '///SUBQUESTIONS' },
    },
    select: {
      id: true,
      questionText: true,
      topic: { select: { name: true } },
      modelAnswer: { select: { modelText: true } },
    },
  });
  const candidates = findDrawnSubQuestionCandidates(
    rows.map((r) => ({ id: r.id, text: r.questionText })),
  );
  const byQuestion = new Map<string, typeof candidates>();
  for (const c of candidates) byQuestion.set(c.id, [...(byQuestion.get(c.id) ?? []), c]);

  const plans: Plan[] = [];
  const errors: string[] = [...problems];
  for (const row of rows) {
    const mine = byQuestion.get(row.id);
    if (!mine) continue;
    const short = row.id.slice(0, 8);
    const { head, parts } = blocks(row.questionText);
    const model = [...(row.modelAnswer?.modelText ?? [])];
    const changes: string[] = [];
    // Work from the last part backwards so splitting never shifts a part not yet handled.
    for (const c of [...mine].sort((a, b) => b.part - a.part)) {
      const key = `${short}:${c.part}`;
      const index = c.part - 1;
      const split = SPLIT[key];
      const xml = DIAGRAMS[key];
      if (!xml) {
        errors.push(`${key}: no diagram written`);
        continue;
      }
      if (labelledShapes(xml) < 2) errors.push(`${key}: diagram has fewer than 2 labelled shapes`);
      if (split) {
        if (index !== parts.length - 1) errors.push(`${key}: only a last part can be split`);
        parts[index] =
          `///(${c.part}:${split.kind})\n${split.drawn}\n///(${c.part + 1})\n${split.written}\n`;
        model.splice(index, 1, xml, split.writtenModel);
        changes.push(
          `part ${c.part}: SPLIT into ${c.part}:${split.kind} "${split.drawn}" + ${c.part + 1} "${split.written}"`,
        );
        continue;
      }
      const kind = c.kind ?? (REWORD[key] ? guessDiagramKind(c.statement) : null);
      if (!kind) {
        errors.push(`${key}: mixed part without a SPLIT entry`);
        continue;
      }
      let body = parts[index]!.replace(/^\/\/\/\(\d+\)/, `///(${c.part}:${kind})`);
      const reword = REWORD[key];
      if (reword) body = body.replace(reword[0], reword[1]);
      parts[index] = body;
      model[index] = xml;
      changes.push(
        `part ${c.part}: ///(${c.part}:${kind})${reword ? ' (reworded)' : ''} + new model diagram`,
      );
    }
    const questionText =
      head + '\n' + parts.map((p) => p.replace(/^\n+/, '').replace(/\n*$/, '\n')).join('');
    const kinds = parseSubQuestionPartKinds(questionText);
    if (countSubQuestionParts(questionText) !== model.length)
      errors.push(
        `${short}: ${countSubQuestionParts(questionText)} parts but ${model.length} model answers`,
      );
    if (
      kinds.filter(Boolean).length <
      mine.filter((m) => !m.mixed || SPLIT[`${short}:${m.part}`]).length
    )
      errors.push(`${short}: a drawn marker did not parse`);
    plans.push({
      id: row.id,
      topic: row.topic.name,
      questionText: questionText.trimEnd(),
      modelText: model,
      changes,
    });
  }

  if (outDir) {
    mkdirSync(outDir, { recursive: true });
    for (const plan of plans) {
      plan.modelText.forEach((text, i) => {
        if (text.includes('<mxGraphModel')) {
          writeFileSync(resolve(outDir, `${plan.id.slice(0, 8)}-part${i + 1}.drawio`), text);
        }
      });
    }
  }
  for (const plan of plans) {
    console.warn(`${plan.id}\t${plan.topic}`);
    for (const change of plan.changes) console.warn(`   ${change}`);
    if (process.argv.includes('--show')) {
      console.warn(plan.questionText.replace(/^/gm, '   | '));
    }
  }
  console.warn(`\n${plans.length} question(s) planned, ${errors.length} problem(s).`);
  for (const error of errors) console.warn(`PROBLEM ${error}`);
  if (!apply) {
    console.warn('Dry run: nothing written. Re-run with --apply to write.');
    return;
  }
  if (errors.length) throw new Error('Fix the problems above before --apply.');
  await prisma.$transaction(
    async (tx) => {
      for (const plan of plans) {
        await tx.question.update({
          where: { id: plan.id },
          data: { questionText: plan.questionText },
        });
        await tx.modelAnswer.update({
          where: { id: plan.id },
          data: { modelText: plan.modelText },
        });
      }
    },
    { timeout: 180_000, maxWait: 30_000 },
  );
  console.warn(`Applied to ${plans.length} question(s).`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
