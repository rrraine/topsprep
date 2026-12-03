/**
 * Custom draw.io shape libraries, handed to the embedded editor inline with its documented
 * `configure` message (`libraries` + `defaultLibraries`), so nothing is fetched from this app.
 * draw.io's built-in UML library mixes every UML diagram's shapes (and has no use case system
 * box), so each UML diagram kind gets its own small library holding just the shapes it uses.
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

/** XML-escapes text used inside an attribute value. */
const esc = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A single shape. */
function shape(title: string, w: number, h: number, value: string, style: string): LibraryEntry {
  return {
    title,
    w,
    h,
    cells: `<mxCell id="2" value="${esc(value)}" style="${style}" vertex="1" parent="1"><mxGeometry width="${w}" height="${h}" as="geometry"/></mxCell>`,
  };
}

/** A line or arrow, drawn left to right. */
function line(title: string, value: string, style: string, w = 100): LibraryEntry {
  return {
    title,
    w,
    h: 0,
    cells: `<mxCell id="2" value="${esc(value)}" style="html=1;rounded=0;${style}" edge="1" parent="1"><mxGeometry width="${w}" relative="1" as="geometry"><mxPoint as="sourcePoint"/><mxPoint x="${w}" as="targetPoint"/></mxGeometry></mxCell>`,
  };
}

const LABEL = 'labelBackgroundColor=#ffffff;';
const NOTE = shape(
  'Note',
  140,
  60,
  'Note',
  'shape=note;whiteSpace=wrap;html=1;size=14;align=left;spacingLeft=4;',
);

/** A UML class box: name, attributes and operations compartments. */
function classBox(title: string, name: string, attrs: string, ops: string): LibraryEntry {
  const text =
    'text;strokeColor=none;fillColor=none;align=left;verticalAlign=top;spacingLeft=4;spacingRight=4;overflow=hidden;rotatable=0;points=[[0,0.5],[1,0.5]];portConstraint=eastwest;html=1;';
  const divider =
    'line;strokeWidth=1;fillColor=none;align=left;verticalAlign=middle;spacingTop=-1;spacingLeft=3;spacingRight=3;rotatable=0;labelPosition=right;points=[];portConstraint=eastwest;';
  const rows = [
    attrs
      ? `<mxCell id="3" value="${esc(attrs)}" style="${text}" vertex="1" parent="2"><mxGeometry y="26" width="160" height="26" as="geometry"/></mxCell>`
      : '',
    `<mxCell id="4" value="" style="${divider}" vertex="1" parent="2"><mxGeometry y="52" width="160" height="8" as="geometry"/></mxCell>`,
    ops
      ? `<mxCell id="5" value="${esc(ops)}" style="${text}" vertex="1" parent="2"><mxGeometry y="60" width="160" height="26" as="geometry"/></mxCell>`
      : '',
  ].join('');
  return {
    title,
    w: 160,
    h: 86,
    cells: `<mxCell id="2" value="${esc(name)}" style="swimlane;fontStyle=1;align=center;verticalAlign=top;childLayout=stackLayout;horizontal=1;startSize=26;horizontalStack=0;resizeParent=1;resizeParentMax=0;resizeLast=0;collapsible=0;marginBottom=0;html=1;" vertex="1" parent="1"><mxGeometry width="160" height="86" as="geometry"/></mxCell>${rows}`,
  };
}

const USE_CASE: LibraryEntry[] = [
  shape(
    'System boundary',
    360,
    280,
    'System',
    'rounded=0;whiteSpace=wrap;html=1;fillColor=none;verticalAlign=top;fontStyle=1;',
  ),
  shape(
    'Actor',
    30,
    60,
    'Actor',
    'shape=umlActor;verticalLabelPosition=bottom;verticalAlign=top;html=1;outlineConnect=0;',
  ),
  shape('Use case', 140, 60, 'Use case', 'ellipse;whiteSpace=wrap;html=1;'),
  line('Association', '', 'endArrow=none;'),
  line('Include', '<<include>>', `dashed=1;endArrow=open;endSize=8;${LABEL}`),
  line('Extend', '<<extend>>', `dashed=1;endArrow=open;endSize=8;${LABEL}`),
  line('Generalization', '', 'endArrow=block;endFill=0;endSize=12;'),
];

const CLASS: LibraryEntry[] = [
  classBox('Class', 'ClassName', '- attribute: type', '+ operation(): type'),
  classBox('Interface', '<<interface>> InterfaceName', '', '+ operation(): type'),
  classBox('Abstract class', '<<abstract>> ClassName', '- attribute: type', '+ operation(): type'),
  classBox('Enumeration', '<<enumeration>> Name', 'LITERAL_ONE\nLITERAL_TWO', ''),
  line('Association', '', 'endArrow=none;'),
  line('Directed association', '', 'endArrow=open;endSize=8;'),
  line('Inheritance', '', 'endArrow=block;endFill=0;endSize=12;'),
  line('Realization', '', 'dashed=1;endArrow=block;endFill=0;endSize=12;'),
  line('Dependency', '', 'dashed=1;endArrow=open;endSize=8;'),
  line('Aggregation', '', 'startArrow=diamondThin;startFill=0;startSize=14;endArrow=none;'),
  line('Composition', '', 'startArrow=diamondThin;startFill=1;startSize=14;endArrow=none;'),
  NOTE,
];

const SEQUENCE: LibraryEntry[] = [
  shape(
    'Lifeline',
    100,
    300,
    'Object',
    'shape=umlLifeline;perimeter=lifelinePerimeter;whiteSpace=wrap;html=1;container=0;dropTarget=0;collapsible=0;recursiveResize=0;outlineConnect=0;portConstraint=eastwest;',
  ),
  shape(
    'Actor lifeline',
    20,
    300,
    'Actor',
    'shape=umlLifeline;participant=umlActor;perimeter=lifelinePerimeter;whiteSpace=wrap;html=1;container=0;dropTarget=0;collapsible=0;recursiveResize=0;verticalAlign=top;spacingTop=36;outlineConnect=0;portConstraint=eastwest;',
  ),
  shape(
    'Activation',
    10,
    80,
    '',
    'html=1;points=[];perimeter=orthogonalPerimeter;outlineConnect=0;targetShapes=umlLifeline;portConstraint=eastwest;',
  ),
  line(
    'Synchronous message',
    'message()',
    `endArrow=block;endFill=1;verticalAlign=bottom;${LABEL}`,
  ),
  line(
    'Asynchronous message',
    'message()',
    `endArrow=open;endSize=8;verticalAlign=bottom;${LABEL}`,
  ),
  line(
    'Return message',
    'return',
    `dashed=1;endArrow=open;endSize=8;verticalAlign=bottom;${LABEL}`,
  ),
  shape(
    'Combined fragment',
    240,
    140,
    'alt',
    'shape=umlFrame;whiteSpace=wrap;html=1;pointerEvents=0;width=60;height=26;',
  ),
  shape('Destroy', 30, 30, '', 'shape=umlDestroy;whiteSpace=wrap;html=1;strokeWidth=3;'),
  NOTE,
];

const ACTIVITY: LibraryEntry[] = [
  shape('Initial node', 30, 30, '', 'ellipse;html=1;fillColor=#000000;'),
  shape('Activity final', 34, 34, '', 'shape=endState;html=1;fillColor=#000000;'),
  shape('Action', 140, 50, 'Action', 'rounded=1;whiteSpace=wrap;html=1;arcSize=30;'),
  shape('Decision / merge', 100, 70, '', 'rhombus;whiteSpace=wrap;html=1;'),
  shape('Fork / join', 200, 8, '', 'rounded=0;html=1;fillColor=#000000;'),
  shape('Object node', 120, 50, 'Object', 'rounded=0;whiteSpace=wrap;html=1;'),
  shape('Swimlane', 240, 400, 'Lane', 'swimlane;whiteSpace=wrap;html=1;startSize=26;fontStyle=1;'),
  line('Control flow', '', 'endArrow=block;endFill=1;'),
  line('Guarded flow', '[guard]', `endArrow=block;endFill=1;${LABEL}`),
  NOTE,
];

const STATE: LibraryEntry[] = [
  shape('Initial state', 30, 30, '', 'ellipse;html=1;fillColor=#000000;'),
  shape('Final state', 34, 34, '', 'shape=endState;html=1;fillColor=#000000;'),
  shape('State', 140, 50, 'State', 'rounded=1;whiteSpace=wrap;html=1;arcSize=30;'),
  shape(
    'Composite state',
    300,
    200,
    'State',
    'rounded=1;whiteSpace=wrap;html=1;arcSize=8;verticalAlign=top;fontStyle=1;fillColor=none;',
  ),
  shape('Choice', 60, 60, '', 'rhombus;whiteSpace=wrap;html=1;'),
  shape('History', 36, 36, 'H', 'ellipse;whiteSpace=wrap;html=1;'),
  shape('Fork / join', 200, 8, '', 'rounded=0;html=1;fillColor=#000000;'),
  line('Transition', 'event [guard] / action', `endArrow=block;endFill=1;${LABEL}`, 160),
  NOTE,
];

/** Library name → its entries. */
const LIBRARIES: Record<string, LibraryEntry[]> = {
  'use-case': USE_CASE,
  class: CLASS,
  sequence: SEQUENCE,
  activity: ACTIVITY,
  state: STATE,
};

const TITLES: Record<string, string> = {
  'use-case': 'Use case shapes',
  class: 'Class diagram shapes',
  sequence: 'Sequence diagram shapes',
  activity: 'Activity diagram shapes',
  state: 'State machine shapes',
};

/** draw.io's own packing for a library entry's `xml`: URI-encode, raw deflate, base64. */
async function compressForDrawio(xml: string): Promise<string> {
  const stream = new Blob([new TextEncoder().encode(encodeURIComponent(xml))])
    .stream()
    .pipeThrough(new CompressionStream('deflate-raw'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/** The id of the library `name`'s entry in the editor's `libraries` config. */
export const drawioLibraryKey = (name: string): string => `tp-${name}`;

/**
 * @description The `config` for draw.io's `{ action: 'configure', config }` message: one custom
 * library holding `name`'s shapes, which is the only section the sidebar opens with (`general` stays
 * available under More Shapes). The URL's `libs` must name the same key, or draw.io ignores the
 * custom section. `null` for an unknown name.
 */
export async function drawioConfigureConfig(name: string): Promise<Record<string, unknown> | null> {
  const entries = Object.hasOwn(LIBRARIES, name) ? LIBRARIES[name] : undefined;
  if (!entries) return null;
  const key = drawioLibraryKey(name);
  const title = TITLES[name] ?? name;
  const data = await Promise.all(
    entries.map(async ({ title: shapeTitle, w, h, cells }) => ({
      xml: await compressForDrawio(base(cells)),
      w,
      h,
      title: shapeTitle,
    })),
  );
  return {
    libraries: [
      {
        title: { main: 'Diagram shapes' },
        entries: [
          {
            id: key,
            title: { main: title },
            desc: { main: title },
            libs: [{ title: { main: title }, data, expand: true }],
          },
        ],
      },
    ],
    defaultLibraries: key,
    enabledLibraries: ['general', key],
  };
}

/** The shape entries of library `name` (for tests), or `null` when there is no such library. */
export function drawioLibraryEntries(name: string): LibraryEntry[] | null {
  return Object.hasOwn(LIBRARIES, name) ? (LIBRARIES[name] ?? null) : null;
}

/** The uncompressed XML of one library entry (for tests). */
export const drawioEntryXml = (entry: LibraryEntry): string => base(entry.cells);
