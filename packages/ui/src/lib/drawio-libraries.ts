/**
 * Custom draw.io shape libraries served by the apps (`/drawio-libs/<name>`) and loaded into the
 * embedded editor with its `clibs` parameter. draw.io's built-in UML library mixes every UML
 * diagram's shapes and has no system box, so use case questions get this small one instead.
 */

interface LibraryEntry {
  title: string;
  w: number;
  h: number;
  /** The cells (inside `<root>`), after the two base cells. */
  cells: string;
}

const base = (cells: string): string =>
  `<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells}</root></mxGraphModel>`;

const edgeStyle = (extra: string): string => `html=1;rounded=0;${extra}`;

const USE_CASE_ENTRIES: LibraryEntry[] = [
  {
    title: 'System boundary',
    w: 360,
    h: 280,
    cells:
      '<mxCell id="2" value="System" style="rounded=0;whiteSpace=wrap;html=1;fillColor=none;verticalAlign=top;fontStyle=1;" vertex="1" parent="1"><mxGeometry width="360" height="280" as="geometry"/></mxCell>',
  },
  {
    title: 'Actor',
    w: 30,
    h: 60,
    cells:
      '<mxCell id="2" value="Actor" style="shape=umlActor;verticalLabelPosition=bottom;verticalAlign=top;html=1;outlineConnect=0;" vertex="1" parent="1"><mxGeometry width="30" height="60" as="geometry"/></mxCell>',
  },
  {
    title: 'Use case',
    w: 140,
    h: 60,
    cells:
      '<mxCell id="2" value="Use case" style="ellipse;whiteSpace=wrap;html=1;" vertex="1" parent="1"><mxGeometry width="140" height="60" as="geometry"/></mxCell>',
  },
  {
    title: 'Association',
    w: 100,
    h: 0,
    cells: `<mxCell id="2" style="${edgeStyle('endArrow=none;')}" edge="1" parent="1"><mxGeometry width="100" relative="1" as="geometry"><mxPoint as="sourcePoint"/><mxPoint x="100" as="targetPoint"/></mxGeometry></mxCell>`,
  },
  {
    title: 'Include',
    w: 100,
    h: 0,
    cells: `<mxCell id="2" value="&lt;&lt;include&gt;&gt;" style="${edgeStyle('dashed=1;endArrow=open;endSize=8;labelBackgroundColor=#ffffff;')}" edge="1" parent="1"><mxGeometry width="100" relative="1" as="geometry"><mxPoint as="sourcePoint"/><mxPoint x="100" as="targetPoint"/></mxGeometry></mxCell>`,
  },
  {
    title: 'Extend',
    w: 100,
    h: 0,
    cells: `<mxCell id="2" value="&lt;&lt;extend&gt;&gt;" style="${edgeStyle('dashed=1;endArrow=open;endSize=8;labelBackgroundColor=#ffffff;')}" edge="1" parent="1"><mxGeometry width="100" relative="1" as="geometry"><mxPoint as="sourcePoint"/><mxPoint x="100" as="targetPoint"/></mxGeometry></mxCell>`,
  },
  {
    title: 'Generalization',
    w: 100,
    h: 0,
    cells: `<mxCell id="2" style="${edgeStyle('endArrow=block;endFill=0;endSize=12;')}" edge="1" parent="1"><mxGeometry width="100" relative="1" as="geometry"><mxPoint as="sourcePoint"/><mxPoint x="100" as="targetPoint"/></mxGeometry></mxCell>`,
  },
];

/** Library name (the path after `/drawio-libs/`) → its entries. */
const LIBRARIES: Record<string, LibraryEntry[]> = { 'use-case': USE_CASE_ENTRIES };

/** The `<mxlibrary>` file draw.io loads for `name`, or `null` when there is no such library. */
export function drawioLibraryXml(name: string): string | null {
  const entries = LIBRARIES[name];
  if (!entries) return null;
  const json = JSON.stringify(
    entries.map(({ title, w, h, cells }) => ({ xml: base(cells), w, h, title })),
  );
  return `<mxlibrary>${json}</mxlibrary>`;
}

/**
 * The response for a library route. draw.io fetches the file from its own origin, so it has to be
 * readable cross-origin (only that origin) and must not need a sign-in.
 */
export function drawioLibraryResponse(name: string): Response {
  const body = drawioLibraryXml(name);
  if (body === null) return new Response('Not found', { status: 404 });
  return new Response(body, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Access-Control-Allow-Origin': 'https://embed.diagrams.net',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
