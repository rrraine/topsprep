import { describe, expect, it } from 'vitest';
import { drawioConfigureConfig, drawioLibraryEntries, drawioLibraryKey } from './drawio-libraries';

type Config = {
  libraries: { entries: { id: string; libs: { data: { xml: string; title: string }[] }[] }[] }[];
  defaultLibraries: string;
  enabledLibraries: string[];
};

describe('drawioLibraryEntries', () => {
  it('has the system boundary, actor, use case and the relationship lines for use case', () => {
    expect(drawioLibraryEntries('use-case')!.map((e) => e.title)).toEqual([
      'System boundary',
      'Actor',
      'Use case',
      'Association',
      'Include',
      'Extend',
      'Generalization',
    ]);
  });
  it('has the class, relationship and note shapes for a class diagram', () => {
    const titles = drawioLibraryEntries('class')!.map((e) => e.title);
    for (const title of ['Class', 'Interface', 'Inheritance', 'Composition', 'Aggregation']) {
      expect(titles).toContain(title);
    }
  });
  it.each(['sequence', 'activity', 'state'])('has more than five shapes for %s', (name) => {
    expect(drawioLibraryEntries(name)!.length).toBeGreaterThan(5);
  });
  it('is unknown for another name', () => {
    expect(drawioLibraryEntries('nope')).toBeNull();
    expect(drawioLibraryEntries('constructor')).toBeNull();
  });
});

describe('drawioConfigureConfig', () => {
  it('puts the library first in the sidebar, next to general, and keeps More Shapes small', async () => {
    const config = (await drawioConfigureConfig('use-case')) as Config;
    const key = drawioLibraryKey('use-case');
    expect(config.defaultLibraries).toBe(`${key};general`);
    expect(config.enabledLibraries).toEqual(['general', key]);
    expect(config.libraries[0]!.entries[0]!.id).toBe(key);
  });
  it('packs each shape the way draw.io reads it (URI-encoded, raw deflate, base64)', async () => {
    const config = (await drawioConfigureConfig('class')) as Config;
    const shape = config.libraries[0]!.entries[0]!.libs[0]!.data[0]!;
    const packed = Uint8Array.from(atob(shape.xml), (char) => char.charCodeAt(0));
    const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const xml = decodeURIComponent(await new Response(stream).text());
    expect(xml.startsWith('<mxGraphModel><root>')).toBe(true);
    expect(xml).toContain('ClassName');
  });
  it('is null for an unknown library', async () => {
    expect(await drawioConfigureConfig('nope')).toBeNull();
  });
});
