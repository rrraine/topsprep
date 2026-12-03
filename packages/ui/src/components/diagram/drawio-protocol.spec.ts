import { describe, expect, it } from 'vitest';
import { buildDrawioEmbedUrl, DRAWIO_ORIGIN, parseDrawioMessage } from './drawio-protocol';

const frame = {};
const msg = (data: unknown, origin = DRAWIO_ORIGIN, source: unknown = frame) => ({
  origin,
  data,
  source,
});

const urlWithLibs = (libs: string, extra = ''): string =>
  `https://embed.diagrams.net/?embed=1&proto=json&spin=1&libs=${libs}${extra}&ui=min&noSaveBtn=1&noExitBtn=1&saveAndExit=0`;

describe('buildDrawioEmbedUrl', () => {
  it('keeps the UML library when no kind is given', () => {
    expect(buildDrawioEmbedUrl()).toBe(urlWithLibs('uml'));
  });
  it.each([
    ['USE_CASE', 'use-case'],
    ['CLASS', 'class'],
    ['SEQUENCE', 'sequence'],
    ['ACTIVITY', 'activity'],
    ['STATE', 'state'],
  ] as const)('opens %s with only its custom library (configure=1)', (kind, name) => {
    expect(buildDrawioEmbedUrl(kind)).toBe(urlWithLibs(`tp-${name}`, '&configure=1'));
  });
  it('loads the entity-relation library for ERD', () => {
    expect(buildDrawioEmbedUrl('ERD')).toBe(urlWithLibs('er'));
  });
  it('loads the flowchart library for FLOWCHART', () => {
    expect(buildDrawioEmbedUrl('FLOWCHART')).toBe(urlWithLibs('flowchart'));
  });
  it('adds general, network and arrow shapes for OTHER_DIAGRAM (architecture diagrams)', () => {
    expect(buildDrawioEmbedUrl('OTHER_DIAGRAM')).toBe(urlWithLibs('general;uml;network;arrows2'));
  });
  it('keeps the UML library for CODE', () => {
    expect(buildDrawioEmbedUrl('CODE')).toBe(urlWithLibs('uml'));
  });
});

describe('parseDrawioMessage', () => {
  it('reads the configure request the editor sends before it starts', () => {
    expect(parseDrawioMessage(msg('{"event":"configure"}'), frame)).toEqual({ kind: 'configure' });
  });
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
