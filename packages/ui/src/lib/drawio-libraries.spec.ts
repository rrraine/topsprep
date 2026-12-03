import { describe, expect, it } from 'vitest';
import { drawioLibraryResponse, drawioLibraryXml } from './drawio-libraries';

describe('drawioLibraryXml', () => {
  it('has the system boundary, actor, use case and the relationship lines', () => {
    const xml = drawioLibraryXml('use-case')!;
    expect(xml.startsWith('<mxlibrary>[')).toBe(true);
    const entries = JSON.parse(xml.slice('<mxlibrary>'.length, -'</mxlibrary>'.length)) as {
      title: string;
      xml: string;
    }[];
    expect(entries.map((e) => e.title)).toEqual([
      'System boundary',
      'Actor',
      'Use case',
      'Association',
      'Include',
      'Extend',
      'Generalization',
    ]);
    for (const entry of entries) expect(entry.xml).toContain('<mxGraphModel>');
  });
  it('is unknown for another name', () => {
    expect(drawioLibraryXml('nope')).toBeNull();
  });
});

describe('drawioLibraryResponse', () => {
  it('is readable by draw.io only, and 404 for an unknown library', () => {
    expect(drawioLibraryResponse('use-case').headers.get('Access-Control-Allow-Origin')).toBe(
      'https://embed.diagrams.net',
    );
    expect(drawioLibraryResponse('nope').status).toBe(404);
  });
});
