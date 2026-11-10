import { Test, TestingModule } from '@nestjs/testing';
import { ContentBankService } from '../src/content-bank/index.js';
import { PrismaService } from '../src/prisma/index.js';
import { AppModule } from './../src/app.module.js';

// Requires a running, Prisma-migrated Postgres reachable via DATABASE_URL (docs/CONVENTIONS.md
// §8 — integration tests hit real infra, not a mock). `docker compose -f infra/docker-compose.yml
// up -d` brings it up.
//
// Proves the whole point of the Question/QuestionItem/QuestionDraft class-table-inheritance
// redesign: a draft's type-specific content (mcqOption here) survives and is readable through a
// real join while only a QuestionDraft marker exists — the gap a mocked-Prisma unit test can't
// meaningfully prove, since the join shape itself (not just the call arguments) is what's being
// verified. Builds its own minimal Domain → Section → Subsection → Topic fixture rather than
// relying on seed.ts having been run — the taxonomy tables are empty in a freshly migrated dev
// DB until someone explicitly reseeds.
describe('ContentBankService.createItem draft content (e2e)', () => {
  let module: TestingModule;
  let contentBank: ContentBankService;
  let prisma: PrismaService;
  let domainId: number;
  const createdQuestionIds: string[] = [];
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  beforeAll(async () => {
    module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    contentBank = module.get(ContentBankService);
    prisma = module.get(PrismaService);
  });

  afterAll(async () => {
    if (createdQuestionIds.length > 0) {
      // Cascades to questionDraft/questionItem/mcqOption rows for these ids.
      await prisma.question.deleteMany({ where: { id: { in: createdQuestionIds } } });
    }
    if (domainId !== undefined) {
      // Section/Subsection/Topic are onDelete: Restrict from Domain — must delete child-first,
      // not just the Domain row (that would throw and silently leak the fixture otherwise).
      await prisma.topic.deleteMany({
        where: { subsection: { section: { domainId } } },
      });
      await prisma.subsection.deleteMany({ where: { section: { domainId } } });
      await prisma.section.deleteMany({ where: { domainId } });
      await prisma.domain.delete({ where: { id: domainId } });
    }
    await module.close();
  });

  it("keeps an under-review multiple-choice item's MCQOption content joinable off its Question row", async () => {
    const domain = await prisma.domain.create({
      data: { code: `TEST-D-${unique}`, name: 'Test Domain' },
    });
    domainId = domain.id;
    const section = await prisma.section.create({
      data: {
        domainId: domain.id,
        code: `TEST-S-${unique}`,
        name: 'Test Section',
        description: 'Test fixture section.',
      },
    });
    const subsection = await prisma.subsection.create({
      data: {
        sectionId: section.id,
        code: `TEST-SS-${unique}`,
        name: 'Test Subsection',
        description: 'Test fixture subsection.',
      },
    });
    const topic = await prisma.topic.create({
      data: { subsectionId: subsection.id, code: `TEST-T-${unique}`, name: 'Test Topic' },
    });

    await contentBank.createItem({
      question: `Draft content survival check ${unique}`,
      topic: topic.name,
      topicId: topic.id,
      type: 'multiple-choice',
      status: 'under-review',
      aiExplanationText: 'Because this is the test fixture.',
      options: ['Correct option', 'Wrong option'],
      correctAnswer: 'Correct option',
    });

    const draft = await prisma.questionDraft.findFirstOrThrow({
      where: { question: { questionText: `Draft content survival check ${unique}` } },
      include: { question: { include: { mcqOption: true } } },
    });
    createdQuestionIds.push(draft.id);

    expect(draft.status).toBe('PENDING');
    expect(draft.question.mcqOption).not.toBeNull();
    // Stored as an array: MCQ correctAnswer is a list so short-answer items can share the column.
    expect(draft.question.mcqOption?.correctAnswer).toEqual(['Correct option']);
    expect(draft.question.mcqOption?.options).toEqual(['Correct option', 'Wrong option']);
  });
});
