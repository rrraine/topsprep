import { describe, expect, it } from 'vitest';
import {
  BLANK_PRACTICAL_STATE,
  buildPracticalPayload,
  countLabelledShapes,
  practicalStateFromItem,
  validatePracticalFields,
} from './practical-fields';

const cell = (id: string, value: string, extra = 'vertex="1"'): string =>
  `<mxCell id="${id}" value="${value}" ${extra} parent="1"><mxGeometry as="geometry"/></mxCell>`;
const xml = (...cells: string[]): string =>
  `<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells.join('')}</root></mxGraphModel>`;

describe('countLabelledShapes', () => {
  it('counts only vertices with a non-blank label', () => {
    expect(
      countLabelledShapes(xml(cell('a', 'User'), cell('b', '  '), cell('c', 'x', 'edge="1"'))),
    ).toBe(1);
  });
  it('counts shapes whose label sits on an object / UserObject wrapper', () => {
    const wrapped = (tag: string, label: string): string =>
      `<${tag} label="${label}" id="w"><mxCell vertex="1" parent="1"/></${tag}>`;
    expect(
      countLabelledShapes(
        xml(wrapped('object', 'Order'), wrapped('UserObject', 'Payment'), cell('a', 'User')),
      ),
    ).toBe(3);
  });
  it('does not count unlabelled or connector wrappers', () => {
    const unlabelled = '<object id="w"><mxCell vertex="1" parent="1"/></object>';
    const blank = '<object label="  " id="x"><mxCell vertex="1" parent="1"/></object>';
    const edge = '<object label="links" id="y"><mxCell edge="1" parent="1"/></object>';
    expect(countLabelledShapes(xml(unlabelled, blank, edge))).toBe(0);
  });
  it('ignores markup-only labels and handles blank input', () => {
    expect(countLabelledShapes(xml(cell('a', '&lt;br&gt;')))).toBe(0);
    expect(countLabelledShapes('')).toBe(0);
  });
});

describe('validatePracticalFields', () => {
  const on = { ...BLANK_PRACTICAL_STATE, enabled: true };
  it('passes when the toggle is off', () => {
    expect(validatePracticalFields(BLANK_PRACTICAL_STATE)).toBeNull();
  });
  it('requires two labelled shapes for a diagram', () => {
    expect(validatePracticalFields({ ...on, kind: 'CLASS', diagramXml: '' })).not.toBeNull();
    expect(
      validatePracticalFields({ ...on, kind: 'CLASS', diagramXml: xml(cell('a', 'A')) }),
    ).not.toBeNull();
    expect(
      validatePracticalFields({
        ...on,
        kind: 'CLASS',
        diagramXml: xml(cell('a', 'A'), cell('b', 'B')),
      }),
    ).toBeNull();
  });
  it('rejects a diagram over the size limit before counting shapes', () => {
    const big = xml(cell('a', 'A'), cell('b', 'B')) + ' '.repeat(90_001);
    expect(validatePracticalFields({ ...on, kind: 'CLASS', diagramXml: big })).toBe(
      'The model diagram is too large.',
    );
  });
  it('requires non-blank code within the limit', () => {
    expect(validatePracticalFields({ ...on, kind: 'CODE', code: '  ' })).not.toBeNull();
    expect(
      validatePracticalFields({ ...on, kind: 'CODE', code: 'x'.repeat(10_001) }),
    ).not.toBeNull();
    expect(validatePracticalFields({ ...on, kind: 'CODE', code: 'print(1)' })).toBeNull();
  });
});

describe('buildPracticalPayload', () => {
  it('is null when off', () => {
    expect(buildPracticalPayload(BLANK_PRACTICAL_STATE)).toBeNull();
  });
  it('sends the diagram XML and no model text for a diagram kind', () => {
    expect(
      buildPracticalPayload({ enabled: true, kind: 'ERD', diagramXml: '<x/>', code: 'ignored' }),
    ).toEqual({ practicalKind: 'ERD', modelDiagramXml: '<x/>' });
  });
  it('sends the code as the model answer for CODE', () => {
    expect(
      buildPracticalPayload({ enabled: true, kind: 'CODE', diagramXml: '<x/>', code: ' a ' }),
    ).toEqual({ practicalKind: 'CODE', criticalThinking: { modelAnswerText: ' a ' } });
  });
});

describe('practicalStateFromItem', () => {
  it('is off for a plain item', () => {
    expect(practicalStateFromItem({}).enabled).toBe(false);
  });
  it('restores a diagram and a code item', () => {
    expect(practicalStateFromItem({ practicalKind: 'CLASS', modelDiagramXml: '<x/>' })).toEqual({
      enabled: true,
      kind: 'CLASS',
      diagramXml: '<x/>',
      code: '',
    });
    expect(
      practicalStateFromItem({
        practicalKind: 'CODE',
        criticalThinking: { modelAnswerText: 'int x;' },
      }),
    ).toMatchObject({ enabled: true, kind: 'CODE', code: 'int x;' });
  });
});
