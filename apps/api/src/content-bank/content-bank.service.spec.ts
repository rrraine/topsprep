import { BadRequestException } from '@nestjs/common';
import type { CreateContentBankItemInput } from '@topsprep/types';
import { describe, expect, it, vi } from 'vitest';
import { ContentBankService } from './content-bank.service.js';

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

describe('ContentBankService.listDiagnosticItems', () => {
  function mcqRow(id: string, topicId: string, areaCode: string) {
    return {
      id,
      topicId,
      topic: { subsection: { section: { area: { code: areaCode } } } },
    };
  }

  function fullItemRow(id: string, topicId: string) {
    return {
      id,
      topicId,
      type: 'MCQ',
      question: `Q ${id}`,
      explanation: 'E',
      difficulty: 'MEDIUM',
      referenceLessonUrl: null,
      contentData: { options: [{ id: 'A', text: 'a' }], answer: 'A' },
      topic: { name: 'Topic', referenceUrl: 'https://example.com' },
    };
  }

  it('caps at one item per topic and never exceeds the requested count', async () => {
    // 3 topics in M1 alone — the cap must still stop at one item per topic.
    const pool = [
      mcqRow('m1-a-1', 'm1-a', 'M1'),
      mcqRow('m1-a-2', 'm1-a', 'M1'),
      mcqRow('m1-b-1', 'm1-b', 'M1'),
      mcqRow('m1-c-1', 'm1-c', 'M1'),
    ];
    const practiceItem = {
      findMany: vi.fn().mockImplementation(({ where }: { where: Record<string, unknown> }) => {
        if (where.type) return Promise.resolve(pool);
        const ids = (where.id as { in: string[] }).in;
        return Promise.resolve(ids.map((id) => fullItemRow(id, 'm1-a')));
      }),
    };
    const service = new ContentBankService({ practiceItem } as never);

    const items = await service.listDiagnosticItems(2);

    // At most one item per topic — never both m1-a-1 and m1-a-2.
    expect(items.length).toBeLessThanOrEqual(2);
    const topicIds = new Set(items.map((item) => item.topicId));
    expect(topicIds.size).toBe(items.length);
  });

  it('returns fewer than requested when the bank has less than count items', async () => {
    const pool = [mcqRow('only-item', 'topic-1', 'M1')];
    const practiceItem = {
      findMany: vi.fn().mockImplementation(({ where }: { where: Record<string, unknown> }) => {
        if (where.type) return Promise.resolve(pool);
        const ids = (where.id as { in: string[] }).in;
        return Promise.resolve(ids.map((id) => fullItemRow(id, 'topic-1')));
      }),
    };
    const service = new ContentBankService({ practiceItem } as never);

    const items = await service.listDiagnosticItems(20);

    expect(items).toHaveLength(1);
    expect(items[0]?.id).toBe('only-item');
  });

  it('returns an empty array when the content bank has no MCQ items at all', async () => {
    const practiceItem = { findMany: vi.fn().mockResolvedValue([]) };
    const service = new ContentBankService({ practiceItem } as never);

    const items = await service.listDiagnosticItems(20);

    expect(items).toEqual([]);
  });
});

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
