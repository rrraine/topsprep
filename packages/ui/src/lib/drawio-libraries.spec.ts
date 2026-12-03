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
  it.each(['class', 'sequence', 'activity', 'state'])('has a non-empty %s library', (name) => {
    const xml = drawioLibraryXml(name)!;
    const entries = JSON.parse(xml.slice('<mxlibrary>'.length, -'</mxlibrary>'.length)) as {
      title: string;
      xml: string;
    }[];
    expect(entries.length).toBeGreaterThan(5);
    for (const entry of entries) expect(entry.xml).toContain('<mxGraphModel>');
  });
  it('has the class, relationship and note shapes for a class diagram', () => {
    const xml = drawioLibraryXml('class')!;
    for (const title of ['Class', 'Interface', 'Inheritance', 'Composition', 'Aggregation']) {
      expect(xml).toContain(`"title":"${title}"`);
    }
  });
  it('is unknown for another name', () => {
    expect(drawioLibraryXml('constructor')).toBeNull();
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
