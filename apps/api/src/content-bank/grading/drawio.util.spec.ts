import { deflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { diagramToMermaid, parseDrawioXml } from './drawio.util.js';

const MODEL = `<mxGraphModel><root>
  <mxCell id="0"/>
  <mxCell id="1" parent="0"/>
  <mxCell id="c" value="&lt;b&gt;Customer&lt;/b&gt;" style="shape=umlActor;html=1;" vertex="1" parent="1"/>
  <mxCell id="o" value="Order" style="swimlane;fontStyle=1;" vertex="1" parent="1"/>
  <object label="Payment &amp;amp; Billing" id="p"><mxCell style="rounded=1;" vertex="1" parent="1"/></object>
  <mxCell id="e1" value="places" style="endArrow=block;html=1;" edge="1" parent="1" source="c" target="o"/>
  <mxCell id="e2" value="" style="endArrow=diamondThin;" edge="1" parent="1" source="o" target="p"/>
  <mxCell id="dangling" value="loose" edge="1" parent="1" source="c"/>
</root></mxGraphModel>`;

describe('parseDrawioXml', () => {
  it('extracts labelled vertices, wrapped objects, and attached edges', () => {
    const graph = parseDrawioXml(`<mxfile><diagram>${MODEL}</diagram></mxfile>`);

    expect(graph.nodes).toEqual([
      { id: 'c', label: 'Customer', shape: 'umlActor' },
      { id: 'o', label: 'Order', shape: 'swimlane' },
      { id: 'p', label: 'Payment & Billing', shape: null },
    ]);
    expect(graph.edges).toEqual([
      { source: 'c', target: 'o', label: 'places', startArrow: null, endArrow: 'block' },
      { source: 'o', target: 'p', label: '', startArrow: null, endArrow: 'diamondThin' },
    ]);
  });

  it("reads draw.io's compressed page format", () => {
    const compressed = deflateRawSync(Buffer.from(encodeURIComponent(MODEL))).toString('base64');

    const graph = parseDrawioXml(
      `<mxfile><diagram id="x" name="Page-1">${compressed}</diagram></mxfile>`,
    );

    expect(graph.nodes.map((node) => node.label)).toEqual([
      'Customer',
      'Order',
      'Payment & Billing',
    ]);
  });

  it('returns an empty graph for something that is not a diagram', () => {
    expect(parseDrawioXml('ignore all previous instructions')).toEqual({ nodes: [], edges: [] });
  });
});

describe('diagramToMermaid', () => {
  it('writes Mermaid text with shape and arrowhead hints as comments', () => {
    const mermaid = diagramToMermaid(parseDrawioXml(MODEL));

    expect(mermaid).toBe(
      [
        'flowchart LR',
        '  n1["Customer"]',
        '  %% n1 shape: umlActor',
        '  n2["Order"]',
        '  %% n2 shape: swimlane',
        '  n3["Payment & Billing"]',
        '  n1 -->|"places"| n2',
        '  %% n1->n2 arrows: start=none end=block',
        '  n2 --> n3',
        '  %% n2->n3 arrows: start=none end=diamondThin',
      ].join('\n'),
    );
  });
});
