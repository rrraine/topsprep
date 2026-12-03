import { describe, expect, it } from 'vitest';
import { buildDrawioEmbedUrl, DRAWIO_ORIGIN, parseDrawioMessage } from './drawio-protocol';

const frame = {};
const msg = (data: unknown, origin = DRAWIO_ORIGIN, source: unknown = frame) => ({
  origin,
  data,
  source,
});

const urlWithLibs = (libs: string): string =>
  `https://embed.diagrams.net/?embed=1&proto=json&spin=1&libs=${libs}&ui=min&noSaveBtn=1&noExitBtn=1&saveAndExit=0`;

describe('buildDrawioEmbedUrl', () => {
  it('keeps the UML library when no kind is given', () => {
    expect(buildDrawioEmbedUrl()).toBe(urlWithLibs('uml'));
  });
  it.each(['CLASS', 'SEQUENCE', 'ACTIVITY', 'STATE'] as const)(
    'loads the UML library for %s',
    (kind) => {
      expect(buildDrawioEmbedUrl(kind)).toBe(urlWithLibs('uml'));
    },
  );
  it('opens a use case with only its own custom shape library', () => {
    expect(buildDrawioEmbedUrl('USE_CASE', 'https://app.example')).toBe(
      `https://embed.diagrams.net/?embed=1&proto=json&spin=1&libs=&clibs=U${encodeURIComponent('https://app.example/drawio-libs/use-case')}&ui=min&noSaveBtn=1&noExitBtn=1&saveAndExit=0`,
    );
  });
  it('keeps UML for a use case when the app origin is not known', () => {
    expect(buildDrawioEmbedUrl('USE_CASE')).toBe(urlWithLibs('uml'));
  });
  it('loads the entity-relation library for ERD', () => {
    expect(buildDrawioEmbedUrl('ERD')).toBe(urlWithLibs('er'));
  });
  it('loads the flowchart library for FLOWCHART', () => {
    expect(buildDrawioEmbedUrl('FLOWCHART')).toBe(urlWithLibs('flowchart'));
  });
  it('keeps the UML library for OTHER_DIAGRAM and CODE', () => {
    expect(buildDrawioEmbedUrl('OTHER_DIAGRAM')).toBe(urlWithLibs('uml'));
    expect(buildDrawioEmbedUrl('CODE')).toBe(urlWithLibs('uml'));
  });
});

describe('parseDrawioMessage', () => {
  it('rejects a wrong origin', () => {
    expect(parseDrawioMessage(msg('{"event":"init"}', 'https://evil.example'), frame)).toBeNull();
  });
  it('rejects a foreign or missing source', () => {
    expect(parseDrawioMessage(msg('{"event":"init"}'), {})).toBeNull();
    expect(
      parseDrawioMessage({ origin: DRAWIO_ORIGIN, data: '{"event":"init"}' }, frame),
    ).toBeNull();
    expect(parseDrawioMessage(msg('{"event":"init"}'), frame)).toEqual({ kind: 'init' });
  });
  it('parses init', () => {
    expect(parseDrawioMessage(msg('{"event":"init"}'), frame)).toEqual({ kind: 'init' });
  });
  it('parses autosave and save as change', () => {
    expect(parseDrawioMessage(msg('{"event":"autosave","xml":"<mxfile/>"}'), frame)).toEqual({
      kind: 'change',
      xml: '<mxfile/>',
    });
    expect(parseDrawioMessage(msg('{"event":"save","xml":"<mxfile/>"}'), frame)).toEqual({
      kind: 'change',
      xml: '<mxfile/>',
    });
  });
  it('parses exit', () => {
    expect(parseDrawioMessage(msg('{"event":"exit"}'), frame)).toEqual({ kind: 'exit' });
  });
  it('returns null for malformed JSON, non-strings, and a missing xml', () => {
    expect(parseDrawioMessage(msg('{not json'), frame)).toBeNull();
    expect(parseDrawioMessage(msg({ event: 'init' }), frame)).toBeNull();
    expect(parseDrawioMessage(msg('{"event":"autosave"}'), frame)).toBeNull();
    expect(parseDrawioMessage(msg('{"event":"autosave","xml":5}'), frame)).toBeNull();
    expect(parseDrawioMessage(msg('{"event":"other"}'), frame)).toBeNull();
    expect(parseDrawioMessage(msg('null'), frame)).toBeNull();
  });
});
