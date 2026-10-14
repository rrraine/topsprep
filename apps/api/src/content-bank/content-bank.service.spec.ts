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
