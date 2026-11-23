import { describe, expect, it } from 'vitest';
import { buildDrawioEmbedUrl, DRAWIO_ORIGIN, parseDrawioMessage } from './drawio-protocol';

const frame = {};
const msg = (data: unknown, origin = DRAWIO_ORIGIN, source: unknown = frame) => ({
  origin,
  data,
  source,
});

describe('buildDrawioEmbedUrl', () => {
  it('returns the exact embed URL', () => {
    expect(buildDrawioEmbedUrl()).toBe(
      'https://embed.diagrams.net/?embed=1&proto=json&spin=1&libs=uml&ui=min&noSaveBtn=1&noExitBtn=1&saveAndExit=0',
    );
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
