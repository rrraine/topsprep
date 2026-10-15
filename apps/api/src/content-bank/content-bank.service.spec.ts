import { BadRequestException } from '@nestjs/common';
import { ItemType } from '@topsprep/db';
import type { CreateContentBankItemInput } from '@topsprep/types';
import { describe, expect, it, vi } from 'vitest';
import { ContentBankService, sampleAcrossTopics } from './content-bank.service.js';

function mcqRow(id: string, answer: string): Record<string, unknown> {
  return {
    id,
    type: 'MCQ',
    contentData: {
      options: [
        { id: 'A', text: 'Option A' },
        { id: 'B', text: 'Option B' },
      ],
      answer,
    },
  };
}

const mermaid = { format: 'mermaid', fileName: 'library.mmd', content: 'flowchart LR\n  A --> B' };

function umlInput(
  performance: Record<string, unknown>,
  explanation = 'Book has many Loans',
): CreateContentBankItemInput {
  return {
    question: 'Draw the library model.',
    topic: 'Topic',
    topicId: 'topic-1',
    type: 'performance',
    difficulty: 'medium',
    status: 'published',
    explanation,
    performance: {
      subtype: 'UML_DIAGRAM',
      scenario: null,
      referenceDiagram: mermaid,
      totalScore: 60,
      ...performance,
    } as never,
  };
}

function setup(): { service: ContentBankService; create: ReturnType<typeof vi.fn> } {
  const create = vi.fn().mockResolvedValue({});
  const prisma = {
    topic: { findUnique: vi.fn().mockResolvedValue({ id: 'topic-1' }) },
    practiceItem: { create },
  };
  return { service: new ContentBankService(prisma as never), create };
}

describe('ContentBankService.createItem — UML/Diagram', () => {
  it('stores only the known UML fields', async () => {
    const { service, create } = setup();
    await service.createItem(umlInput({ modelAnswer: 'stray', rubric: {} }), 'admin-1');

    const data = (create.mock.calls[0]?.[0] as { data: { contentData: unknown } }).data;
    expect(data.contentData).toEqual({
      subtype: 'UML_DIAGRAM',
      scenario: null,
      referenceDiagram: mermaid,
      totalScore: 60,
    });
  });

  it('accepts a draw.io reference diagram', async () => {
    const { service, create } = setup();
    await service.createItem(
      umlInput({
        referenceDiagram: {
          format: 'drawio',
          fileName: 'library.xml',
          content: '<mxfile><diagram><mxGraphModel /></diagram></mxfile>',
        },
      }),
      'admin-1',
    );
    expect(create).toHaveBeenCalledOnce();
  });

  it.each([
    ['an unsupported format', { referenceDiagram: { ...mermaid, format: 'pdf' } }],
    ['an empty diagram', { referenceDiagram: { ...mermaid, content: '   ' } }],
    ['a missing diagram', { referenceDiagram: undefined }],
    [
      'XML that is not a draw.io file',
      { referenceDiagram: { format: 'drawio', fileName: 'a.xml', content: '<note>hi</note>' } },
    ],
    ['an oversized diagram', { referenceDiagram: { ...mermaid, content: 'x'.repeat(90_001) } }],
    ['a score under 40', { totalScore: 35 }],
    ['a score over 100', { totalScore: 105 }],
  ])('rejects %s', async (_label, performance) => {
    const { service, create } = setup();
    await expect(service.createItem(umlInput(performance), 'admin-1')).rejects.toThrow(
      BadRequestException,
    );
    expect(create).not.toHaveBeenCalled();
  });

  it('rejects an empty explanation, since it is the model answer', async () => {
    const { service } = setup();
    await expect(service.createItem(umlInput({}, '  '), 'admin-1')).rejects.toThrow(
      BadRequestException,
    );
  });
});

describe('ContentBankService.gradeMcqResponses', () => {
  it('grades each response against the stored answer, never the client', async () => {
    const findMany = vi.fn().mockResolvedValue([mcqRow('item-1', 'A'), mcqRow('item-2', 'B')]);
    const service = new ContentBankService({ practiceItem: { findMany } } as never);

    const result = await service.gradeMcqResponses([
      { itemId: 'item-1', selectedOptionId: 'A' }, // matches stored answer
      { itemId: 'item-2', selectedOptionId: 'A' }, // does not match stored answer ('B')
    ]);

    expect(result).toEqual([
      { itemId: 'item-1', isCorrect: true },
      { itemId: 'item-2', isCorrect: false },
    ]);
  });

  it('rejects a response referencing an unknown itemId', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const service = new ContentBankService({ practiceItem: { findMany } } as never);

    await expect(
      service.gradeMcqResponses([{ itemId: 'missing', selectedOptionId: 'A' }]),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects a response referencing a non-MCQ item', async () => {
    const findMany = vi
      .fn()
      .mockResolvedValue([
        { id: 'item-3', type: 'SHORT_ANSWER', contentData: { subtype: 'WRITTEN' } },
      ]);
    const service = new ContentBankService({ practiceItem: { findMany } } as never);

    await expect(
      service.gradeMcqResponses([{ itemId: 'item-3', selectedOptionId: 'A' }]),
    ).rejects.toThrow(BadRequestException);
  });
});

describe('sampleAcrossTopics', () => {
  function rowsFor(topicCounts: Record<string, number>): { id: string; topicId: string }[] {
    return Object.entries(topicCounts).flatMap(([topicId, count]) =>
      Array.from({ length: count }, (_, i) => ({ id: `${topicId}-${i}`, topicId })),
    );
  }

  it('spreads the sample evenly across topics via round-robin, not just the largest topic', () => {
    const rows = rowsFor({ t1: 5, t2: 5, t3: 5 }); // 3 equal-sized topics, 5 items each
    const result = sampleAcrossTopics(rows, 9); // 9 = exactly 3 full rounds over 3 topics

    expect(result).toHaveLength(9);
    expect(new Set(result).size).toBe(9); // no duplicates
    const countByTopic = new Map<string, number>();
    for (const id of result) {
      const topicId = id.split('-')[0];
      countByTopic.set(topicId, (countByTopic.get(topicId) ?? 0) + 1);
    }
    expect(countByTopic.get('t1')).toBe(3);
    expect(countByTopic.get('t2')).toBe(3);
    expect(countByTopic.get('t3')).toBe(3);
  });

  it('returns every available id, not the target count, when there are not enough items', () => {
    const rows = rowsFor({ t1: 2, t2: 2 }); // 4 items total
    const result = sampleAcrossTopics(rows, 10);

    expect(result).toHaveLength(4);
    expect(new Set(result)).toEqual(new Set(rows.map((r) => r.id)));
  });

  it('returns an empty array when there are no items', () => {
    expect(sampleAcrossTopics([], 10)).toEqual([]);
  });
});

describe('ContentBankService.getDiagnosticItems', () => {
  it('samples MCQ items only, then shapes them via getStudentItems', async () => {
    const findMany = vi.fn().mockResolvedValue([
      { id: 'i1', topicId: 't1' },
      { id: 'i2', topicId: 't1' },
      { id: 'i3', topicId: 't2' },
    ]);
    const service = new ContentBankService({ practiceItem: { findMany } } as never);
    const getStudentItems = vi.spyOn(service, 'getStudentItems').mockResolvedValue([]);

    await service.getDiagnosticItems(2);

    expect(findMany).toHaveBeenCalledWith({
      where: { type: ItemType.MCQ },
      select: { id: true, topicId: true },
    });
    expect(getStudentItems).toHaveBeenCalledOnce();
    expect(getStudentItems.mock.calls[0]?.[0]).toHaveLength(2);
  });
});

describe('ContentBankService explanation cache (A4 — per item, not per student)', () => {
  function setupExplanationCache(): {
    service: ContentBankService;
    findUnique: ReturnType<typeof vi.fn>;
    upsert: ReturnType<typeof vi.fn>;
  } {
    const findUnique = vi.fn();
    const upsert = vi.fn().mockResolvedValue({});
    const prisma = { itemExplanation: { findUnique, upsert } };
    return { service: new ContentBankService(prisma as never), findUnique, upsert };
  }

  describe('getCachedExplanation', () => {
    it('returns null when no row exists for the item', async () => {
      const { service, findUnique } = setupExplanationCache();
      findUnique.mockResolvedValue(null);

      await expect(service.getCachedExplanation('item-1', 'gemini-2.5-flash')).resolves.toBeNull();
      expect(findUnique).toHaveBeenCalledWith({ where: { itemId: 'item-1' } });
    });

    it('returns null when the cached row was generated by a different model', async () => {
      const { service, findUnique } = setupExplanationCache();
      findUnique.mockResolvedValue({ content: 'stale', model: 'gemini-2.0-flash' });

      await expect(service.getCachedExplanation('item-1', 'gemini-2.5-flash')).resolves.toBeNull();
    });

    it('returns the cached content when the model matches', async () => {
      const { service, findUnique } = setupExplanationCache();
      findUnique.mockResolvedValue({ content: 'Because X.', model: 'gemini-2.5-flash' });

      await expect(service.getCachedExplanation('item-1', 'gemini-2.5-flash')).resolves.toBe(
        'Because X.',
      );
    });

    it('returns null instead of throwing when itemId is not a well-formed id', async () => {
      const { service, findUnique } = setupExplanationCache();
      findUnique.mockRejectedValue(new Error('Inconsistent column data: Malformed UUID'));

      await expect(
        service.getCachedExplanation('not-a-uuid', 'gemini-2.5-flash'),
      ).resolves.toBeNull();
    });
  });

  describe('cacheExplanation', () => {
    it('upserts the explanation row for the item', async () => {
      const { service, upsert } = setupExplanationCache();

      await service.cacheExplanation('item-1', 'Because X.', 'gemini-2.5-flash');

      expect(upsert).toHaveBeenCalledWith({
        where: { itemId: 'item-1' },
        create: { itemId: 'item-1', content: 'Because X.', model: 'gemini-2.5-flash' },
        update: expect.objectContaining({ content: 'Because X.', model: 'gemini-2.5-flash' }),
      });
    });

    it('swallows a write failure instead of throwing (e.g. itemId has no matching PracticeItem)', async () => {
      const { service, upsert } = setupExplanationCache();
      upsert.mockRejectedValue(new Error('Foreign key constraint failed'));

      await expect(
        service.cacheExplanation('not-a-real-item', 'Because X.', 'gemini-2.5-flash'),
      ).resolves.toBeUndefined();
    });
  });

  describe('getAuthoredExplanation', () => {
    function setupAuthored(): {
      service: ContentBankService;
      findUnique: ReturnType<typeof vi.fn>;
    } {
      const findUnique = vi.fn();
      const prisma = { practiceItem: { findUnique } };
      return { service: new ContentBankService(prisma as never), findUnique };
    }

    it("returns the item's authored explanation when it has one", async () => {
      const { service, findUnique } = setupAuthored();
      findUnique.mockResolvedValue({ explanation: 'Because X is the right answer.' });

      await expect(service.getAuthoredExplanation('item-1')).resolves.toBe(
        'Because X is the right answer.',
      );
      expect(findUnique).toHaveBeenCalledWith({
        where: { id: 'item-1' },
        select: { explanation: true },
      });
    });

    it('returns null when the item has no matching row', async () => {
      const { service, findUnique } = setupAuthored();
      findUnique.mockResolvedValue(null);

      await expect(service.getAuthoredExplanation('item-1')).resolves.toBeNull();
    });

    it('returns null when the explanation is blank', async () => {
      const { service, findUnique } = setupAuthored();
      findUnique.mockResolvedValue({ explanation: '   ' });

      await expect(service.getAuthoredExplanation('item-1')).resolves.toBeNull();
    });

    it.each(['N/A', 'No additional explanation provided.'])(
      'returns null when the stored value is the import pipeline\'s "%s" sentinel, not a real explanation',
      async (sentinel) => {
        const { service, findUnique } = setupAuthored();
        findUnique.mockResolvedValue({ explanation: sentinel });

        await expect(service.getAuthoredExplanation('item-1')).resolves.toBeNull();
      },
    );

    it('returns null instead of throwing when itemId is not a well-formed id', async () => {
      const { service, findUnique } = setupAuthored();
      findUnique.mockRejectedValue(new Error('Inconsistent column data: Malformed UUID'));

      await expect(service.getAuthoredExplanation('not-a-uuid')).resolves.toBeNull();
    });
  });
});
