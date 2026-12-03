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
        '%% Generic node/edge listing of a draw.io diagram. It is NOT a flowchart: the diagram type is',
        '%% whatever the question asks for. Judge notation from the shape and arrow comments.',
        'graph LR',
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

describe('parseDrawioXml — hostile input stays fast', () => {
  const crafted: Array<[string, string]> = [
    ['unclosed <object> run', '<mxGraphModel' + '<object '.repeat(11000)],
    ['unclosed <diagram> run', '<mxfile' + '<diagram>'.repeat(9990)],
    ['unclosed <mxCell run', '<mxGraphModel' + '<mxCell '.repeat(11000)],
    ['nested objects', '<mxGraphModel>' + '<object id="a">'.repeat(6000)],
    ['long attribute word run', '<mxGraphModel><mxCell ' + 'a'.repeat(80000)],
    [
      'unclosed escaped tags in a label',
      `<mxGraphModel><mxCell id="a" vertex="1" value="${'&lt;'.repeat(20000)}"/>`,
    ],
  ];

  it.each(crafted)('parses %s in well under a second and finds no nodes', (_name, xml) => {
    const started = performance.now();
    const graph = parseDrawioXml(xml);
    expect(performance.now() - started).toBeLessThan(500);
    expect(graph.nodes).toHaveLength(0);
  });

  it('stops collecting once the total inflated size passes the cap', () => {
    const filler = `<mxGraphModel><root><mxCell id="x" value="${'a'.repeat(1_400_000)}" vertex="1"/></root></mxGraphModel>`;
    const page = (id: string): string => `<mxCell id="${id}" value="${id}" vertex="1"/>`;
    const big = (id: string): string =>
      deflateRawSync(Buffer.from(encodeURIComponent(filler + page(id)))).toString('base64');
    const small = deflateRawSync(
      Buffer.from(encodeURIComponent(`<mxGraphModel>${page('late')}</mxGraphModel>`)),
    ).toString('base64');
    // Each big page inflates to ~1.4 MB+: the first fits, the second overflows the shared 2 MB budget.
    const xml = `<mxfile><diagram>${big('p1')}</diagram><diagram>${big('p2')}</diagram><diagram>${small}</diagram></mxfile>`;

    const labels = parseDrawioXml(xml).nodes.map((node) => node.id);

    expect(labels).toContain('p1');
    expect(labels).not.toContain('p2');
    expect(labels).not.toContain('late');
  });
});

describe('parseDrawioXml — hostile labels stay fast', () => {
  const manyCells = (value: string): string =>
    '<mxGraphModel><root>' +
    Array.from({ length: 17 }, (_, i) => `<mxCell id="c${i}" value="${value}" vertex="1"/>`).join(
      '',
    ) +
    '</root></mxGraphModel>';

  it.each([
    ['unclosed < run', '<'.repeat(5000)],
    ['repeated <br', '<br'.repeat(1600)],
    ['escaped < run', '&lt;'.repeat(1250)],
  ])('strips tags from a %s label in linear time', (_name, label) => {
    const started = performance.now();
    const graph = parseDrawioXml(manyCells(label));
    expect(performance.now() - started).toBeLessThan(500);
    expect(graph.nodes).toHaveLength(17);
    expect(graph.nodes[0]?.label.length).toBeLessThanOrEqual(5000);
  });

  it('still strips well-formed tags from a label', () => {
    const graph = parseDrawioXml(manyCells('&lt;b&gt;Hi&lt;/b&gt;&lt;br&gt;there'));
    expect(graph.nodes[0]?.label).toBe('Hi there');
  });
});
