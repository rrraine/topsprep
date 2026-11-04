import type { ReactNode } from 'react';

/** The eight diagram types the Mock Exam's Diagram tool offers. */
export type DiagramType =
  'activity' | 'class' | 'component' | 'er' | 'flowchart' | 'sequence' | 'ui' | 'usecase';

export const DIAGRAM_TYPES: ReadonlyArray<{ id: DiagramType; label: string }> = [
  { id: 'activity', label: 'Activity diagram' },
  { id: 'class', label: 'Class diagram' },
  { id: 'component', label: 'Component diagram' },
  { id: 'er', label: 'ER diagram' },
  { id: 'flowchart', label: 'Flowchart' },
  { id: 'sequence', label: 'Sequence diagram' },
  { id: 'ui', label: 'UI wireframe' },
  { id: 'usecase', label: 'Use case diagram' },
];

export type ShapeKind =
  | 'start'
  | 'end'
  | 'action'
  | 'decision'
  | 'fork'
  | 'note'
  | 'text'
  | 'class'
  | 'interface'
  | 'component'
  | 'provided'
  | 'package'
  | 'entity'
  | 'weak-entity'
  | 'attribute'
  | 'relationship'
  | 'terminator'
  | 'process'
  | 'io'
  | 'database'
  | 'document'
  | 'actor'
  | 'lifeline'
  | 'activation'
  | 'window'
  | 'button'
  | 'textfield'
  | 'checkbox'
  | 'dropdown'
  | 'label'
  | 'usecase'
  | 'boundary';

/** The Format panel's five fills — each maps to a `--pb-*` surface/green token. */
export type FillToken = 'surface' | 'surface-3' | 'green-50' | 'green-100' | 'green-200';

export const FILL_OPTIONS: ReadonlyArray<{
  id: FillToken;
  label: string;
  /** Tailwind classes are spelled out in full so the scanner sees them. */
  swatchClass: string;
  svgClass: string;
}> = [
  { id: 'surface', label: 'Surface', swatchClass: 'bg-pb-surface', svgClass: 'fill-pb-surface' },
  {
    id: 'surface-3',
    label: 'Grey',
    swatchClass: 'bg-pb-surface-3',
    svgClass: 'fill-pb-surface-3',
  },
  {
    id: 'green-50',
    label: 'Green 50',
    swatchClass: 'bg-pb-green-50',
    svgClass: 'fill-pb-green-50',
  },
  {
    id: 'green-100',
    label: 'Green 100',
    swatchClass: 'bg-pb-green-100',
    svgClass: 'fill-pb-green-100',
  },
  {
    id: 'green-200',
    label: 'Green 200',
    swatchClass: 'bg-pb-green-200',
    svgClass: 'fill-pb-green-200',
  },
];

export interface ShapeSpec {
  label: string;
  /** Default size and text when added from the palette. */
  w: number;
  h: number;
  text: string;
  fill: FillToken;
  /** Inserted behind the other shapes (containers: boundary, window, package). */
  behind?: boolean;
}

export const SHAPE_SPECS: Record<ShapeKind, ShapeSpec> = {
  start: { label: 'Start', w: 30, h: 30, text: '', fill: 'surface' },
  end: { label: 'End', w: 34, h: 34, text: '', fill: 'surface' },
  action: { label: 'Action', w: 120, h: 50, text: 'Action', fill: 'surface' },
  decision: { label: 'Decision', w: 90, h: 70, text: '', fill: 'surface' },
  fork: { label: 'Fork bar', w: 120, h: 10, text: '', fill: 'surface' },
  note: { label: 'Note', w: 120, h: 60, text: 'Note', fill: 'green-50' },
  text: { label: 'Text', w: 100, h: 30, text: 'Text', fill: 'surface' },
  class: {
    label: 'Class',
    w: 150,
    h: 110,
    text: 'ClassName\n- field: Type\n+ method()',
    fill: 'surface',
  },
  interface: {
    label: 'Interface',
    w: 150,
    h: 80,
    text: '«interface» Name\n+ method()',
    fill: 'surface',
  },
  component: { label: 'Component', w: 140, h: 70, text: 'Component', fill: 'surface' },
  provided: { label: 'Provided interface', w: 80, h: 30, text: '', fill: 'surface' },
  package: { label: 'Package', w: 180, h: 120, text: 'Package', fill: 'surface', behind: true },
  entity: { label: 'Entity', w: 120, h: 50, text: 'Entity', fill: 'surface' },
  'weak-entity': { label: 'Weak entity', w: 120, h: 50, text: 'Weak entity', fill: 'surface' },
  attribute: { label: 'Attribute', w: 110, h: 46, text: 'attribute', fill: 'surface' },
  relationship: { label: 'Relationship', w: 130, h: 76, text: 'relates', fill: 'surface' },
  terminator: { label: 'Terminator', w: 120, h: 44, text: 'Start', fill: 'surface' },
  process: { label: 'Process', w: 120, h: 50, text: 'Process', fill: 'surface' },
  io: { label: 'Input / Output', w: 130, h: 50, text: 'Input', fill: 'surface' },
  database: { label: 'Database', w: 90, h: 80, text: 'Database', fill: 'surface' },
  document: { label: 'Document', w: 120, h: 64, text: 'Document', fill: 'surface' },
  actor: { label: 'Actor', w: 60, h: 100, text: 'Actor', fill: 'surface' },
  lifeline: { label: 'Lifeline', w: 110, h: 260, text: 'Object', fill: 'surface', behind: true },
  activation: { label: 'Activation bar', w: 14, h: 80, text: '', fill: 'surface' },
  window: { label: 'Window', w: 280, h: 190, text: 'Window', fill: 'surface', behind: true },
  button: { label: 'Button', w: 100, h: 34, text: 'Button', fill: 'surface-3' },
  textfield: { label: 'Text field', w: 170, h: 32, text: 'Text field', fill: 'surface' },
  checkbox: { label: 'Checkbox', w: 130, h: 24, text: 'Checkbox', fill: 'surface' },
  dropdown: { label: 'Dropdown', w: 150, h: 32, text: 'Dropdown', fill: 'surface' },
  label: { label: 'Label', w: 100, h: 24, text: 'Label', fill: 'surface' },
  usecase: { label: 'Use case', w: 150, h: 64, text: 'Use case', fill: 'surface' },
  boundary: {
    label: 'System boundary',
    w: 320,
    h: 240,
    text: 'System',
    fill: 'surface',
    behind: true,
  },
};

/** Which shapes each diagram type's palette offers, in order. */
export const PALETTE: Record<DiagramType, readonly ShapeKind[]> = {
  activity: ['start', 'end', 'action', 'decision', 'fork', 'note', 'text'],
  class: ['class', 'interface', 'note', 'text'],
  component: ['component', 'provided', 'package', 'note', 'text'],
  er: ['entity', 'weak-entity', 'attribute', 'relationship', 'text'],
  flowchart: ['terminator', 'process', 'decision', 'io', 'database', 'document', 'text'],
  sequence: ['actor', 'lifeline', 'activation', 'note', 'text'],
  ui: ['window', 'button', 'textfield', 'checkbox', 'dropdown', 'label'],
  usecase: ['actor', 'usecase', 'boundary', 'text'],
};

// --- Text layout -------------------------------------------------------------------------------

/** Kinds whose first text line is a header band and the rest is body (class, interface, lifeline,
 *  window, boundary, plus the package's tab) — the band's height in px. */
const HEADER_HEIGHT: Partial<Record<ShapeKind, number>> = {
  class: 26,
  interface: 26,
  package: 24,
  window: 26,
  boundary: 26,
  lifeline: 30,
};

export interface TextRegion {
  x: number;
  y: number;
  w: number;
  h: number;
  align: 'center' | 'left';
  valign: 'center' | 'top';
  /** Which part of the shape's text this region shows. */
  part: 'all' | 'first' | 'rest';
  bold?: boolean;
}

/** Where a shape's text sits, in the shape's own coordinates. Empty for shapes with no text. */
export function textRegions(kind: ShapeKind, w: number, h: number): TextRegion[] {
  const header = HEADER_HEIGHT[kind];
  if (header !== undefined) {
    const headerWidth = kind === 'package' ? Math.min(w * 0.5, 110) : w;
    const leftAligned = kind === 'window' || kind === 'boundary';
    return [
      {
        x: 0,
        y: 0,
        w: headerWidth,
        h: header,
        align: leftAligned ? 'left' : 'center',
        valign: 'center',
        part: 'first',
        bold: true,
      },
      {
        x: 0,
        y: header,
        w,
        h: Math.max(0, h - header),
        align: 'left',
        valign: 'top',
        part: 'rest',
      },
    ];
  }
  const centered = (x: number, y: number, rw: number, rh: number): TextRegion[] => [
    {
      x,
      y,
      w: Math.max(0, rw),
      h: Math.max(0, rh),
      align: 'center',
      valign: 'center',
      part: 'all',
    },
  ];
  const left = (x: number, y: number, rw: number, rh: number): TextRegion[] => [
    { x, y, w: Math.max(0, rw), h: Math.max(0, rh), align: 'left', valign: 'center', part: 'all' },
  ];
  switch (kind) {
    case 'start':
    case 'end':
    case 'fork':
    case 'activation':
    case 'provided':
      return [];
    case 'actor':
      return centered(0, 64, w, h - 64);
    case 'database':
      return centered(0, 14, w, h - 14);
    case 'component':
      return centered(14, 0, w - 14, h);
    case 'document':
      return centered(0, 0, w, h - 10);
    case 'io':
      return centered(w * 0.15, 0, w * 0.7, h);
    case 'checkbox':
      return left(24, 0, w - 24, h);
    case 'textfield':
      return left(8, 0, w - 12, h);
    case 'dropdown':
      return left(8, 0, w - 30, h);
    case 'label':
      return left(0, 0, w, h);
    default:
      return centered(4, 2, w - 8, h - 4);
  }
}

/** Splits a header-band shape's text into its first line and the rest. */
export function splitText(text: string): { first: string; rest: string } {
  const [first = '', ...rest] = text.split('\n');
  return { first, rest: rest.join('\n') };
}

// --- Drawing -----------------------------------------------------------------------------------

/**
 * @description Draws a shape's outline in its own coordinate box (0,0 → w,h). Strokes are `#353535`
 * (`stroke-pb-ink`); fills come from the surface tokens, except start/end/fork which are solid ink.
 * `strokeWidth` is 1.5 on the canvas and scaled up for palette previews so they don't thin out.
 * Text is drawn separately (see `textRegions`).
 */
export function drawShape(
  kind: ShapeKind,
  w: number,
  h: number,
  fillClass: string,
  strokeWidth: number,
): ReactNode {
  const stroke = `stroke-pb-ink`;
  const shape = `${fillClass} ${stroke}`;
  const open = `fill-none ${stroke}`;
  const solid = 'fill-pb-ink stroke-pb-ink';
  const common = { strokeWidth, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  const cx = w / 2;
  const cy = h / 2;

  switch (kind) {
    case 'start':
      return <ellipse cx={cx} cy={cy} rx={cx} ry={cy} className={solid} {...common} />;
    case 'end':
      return (
        <>
          <ellipse
            cx={cx}
            cy={cy}
            rx={cx}
            ry={cy}
            className="fill-pb-surface stroke-pb-ink"
            {...common}
          />
          <ellipse cx={cx} cy={cy} rx={w * 0.3} ry={h * 0.3} className={solid} {...common} />
        </>
      );
    case 'action':
      return <rect width={w} height={h} rx={12} className={shape} {...common} />;
    case 'process':
    case 'entity':
      return <rect width={w} height={h} rx={2} className={shape} {...common} />;
    case 'decision':
    case 'relationship':
      return (
        <polygon points={`${cx},0 ${w},${cy} ${cx},${h} 0,${cy}`} className={shape} {...common} />
      );
    case 'fork':
    case 'activation':
      return <rect width={w} height={h} className={kind === 'fork' ? solid : shape} {...common} />;
    case 'note':
      return (
        <>
          <path d={`M0 0 H${w - 14} L${w} 14 V${h} H0 Z`} className={shape} {...common} />
          <path d={`M${w - 14} 0 V14 H${w}`} className={open} {...common} />
        </>
      );
    case 'text':
    case 'label':
      return <rect width={w} height={h} className="fill-transparent stroke-none" />;
    case 'class': {
      const body = 26 + (h - 26) / 2;
      return (
        <>
          <rect width={w} height={h} rx={2} className={shape} {...common} />
          <path d={`M0 26 H${w} M0 ${body} H${w}`} className={open} {...common} />
        </>
      );
    }
    case 'interface':
      return (
        <>
          <rect width={w} height={h} rx={2} className={shape} {...common} />
          <path d={`M0 26 H${w}`} className={open} {...common} />
        </>
      );
    case 'component':
      return (
        <>
          <rect x={8} width={w - 8} height={h} rx={2} className={shape} {...common} />
          <rect x={0} y={h * 0.26} width={16} height={9} className={shape} {...common} />
          <rect x={0} y={h * 0.58} width={16} height={9} className={shape} {...common} />
        </>
      );
    case 'provided':
      return (
        <>
          <path d={`M0 ${cy} H${w - 20}`} className={open} {...common} />
          <circle cx={w - 10} cy={cy} r={9} className={shape} {...common} />
        </>
      );
    case 'package': {
      const tab = Math.min(w * 0.5, 110);
      return (
        <>
          <rect x={0} y={0} width={tab} height={24} className={shape} {...common} />
          <rect x={0} y={24} width={w} height={Math.max(0, h - 24)} className={shape} {...common} />
        </>
      );
    }
    case 'weak-entity':
      return (
        <>
          <rect width={w} height={h} rx={2} className={shape} {...common} />
          <rect
            x={5}
            y={5}
            width={Math.max(0, w - 10)}
            height={Math.max(0, h - 10)}
            className={open}
            {...common}
          />
        </>
      );
    case 'attribute':
    case 'usecase':
      return <ellipse cx={cx} cy={cy} rx={cx} ry={cy} className={shape} {...common} />;
    case 'terminator':
      return <rect width={w} height={h} rx={h / 2} className={shape} {...common} />;
    case 'io':
      return (
        <polygon
          points={`${w * 0.15},0 ${w},0 ${w * 0.85},${h} 0,${h}`}
          className={shape}
          {...common}
        />
      );
    case 'database':
      return (
        <>
          <path
            d={`M0 10 A${cx} 10 0 0 1 ${w} 10 V${h - 10} A${cx} 10 0 0 1 0 ${h - 10} Z`}
            className={shape}
            {...common}
          />
          <path d={`M0 10 A${cx} 10 0 0 0 ${w} 10`} className={open} {...common} />
        </>
      );
    case 'document':
      return (
        <path
          d={`M0 0 H${w} V${h - 10} Q${w * 0.75} ${h - 24} ${cx} ${h - 10} T0 ${h - 10} Z`}
          className={shape}
          {...common}
        />
      );
    case 'actor': {
      const x = cx;
      return (
        <>
          <circle cx={x} cy={11} r={9} className={shape} {...common} />
          <path
            d={`M${x} 20 V44 M${x - 16} 28 H${x + 16} M${x} 44 L${x - 13} 62 M${x} 44 L${x + 13} 62`}
            className={open}
            {...common}
          />
        </>
      );
    }
    case 'lifeline':
      return (
        <>
          <rect width={w} height={30} rx={2} className={shape} {...common} />
          <path d={`M${cx} 30 V${h}`} className={open} strokeDasharray="6 4" {...common} />
        </>
      );
    case 'window':
      return (
        <>
          <rect width={w} height={h} rx={6} className={shape} {...common} />
          <path
            d={`M0 6 A6 6 0 0 1 6 0 H${w - 6} A6 6 0 0 1 ${w} 6 V26 H0 Z`}
            className="fill-pb-surface-3 stroke-pb-ink"
            {...common}
          />
        </>
      );
    case 'boundary':
      return (
        <>
          <rect width={w} height={h} rx={2} className={shape} {...common} />
          <path d={`M0 26 H${w}`} className={open} {...common} />
        </>
      );
    case 'button':
      return <rect width={w} height={h} rx={8} className={shape} {...common} />;
    case 'textfield':
      return <rect width={w} height={h} rx={4} className={shape} {...common} />;
    case 'checkbox':
      return (
        <>
          <rect x={1} y={cy - 7} width={14} height={14} rx={3} className={shape} {...common} />
          <path d={`M4 ${cy} l3 3 l5 -6`} className={open} {...common} />
        </>
      );
    case 'dropdown':
      return (
        <>
          <rect width={w} height={h} rx={4} className={shape} {...common} />
          <path d={`M${w - 22} ${cy - 3} l6 6 l6 -6`} className={open} {...common} />
        </>
      );
    default:
      return null;
  }
}

// --- Connector geometry ------------------------------------------------------------------------

type OutlineKind = 'rect' | 'ellipse' | 'diamond';

const ELLIPSE_KINDS: ReadonlySet<ShapeKind> = new Set(['start', 'end', 'attribute', 'usecase']);
const DIAMOND_KINDS: ReadonlySet<ShapeKind> = new Set(['decision', 'relationship']);

function outlineOf(kind: ShapeKind): OutlineKind {
  if (ELLIPSE_KINDS.has(kind)) return 'ellipse';
  if (DIAMOND_KINDS.has(kind)) return 'diamond';
  return 'rect';
}

export interface ShapeBox {
  kind: ShapeKind;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** How far along a centre-to-centre vector (0–1 of the way to the other centre) the shape's
 *  border lies: the fraction to travel from this centre before leaving the shape. */
function borderFraction(box: ShapeBox, dx: number, dy: number): number {
  const hw = box.w / 2;
  const hh = box.h / 2;
  const outline = outlineOf(box.kind);
  if (outline === 'ellipse') return 1 / Math.sqrt((dx / hw) ** 2 + (dy / hh) ** 2);
  if (outline === 'diamond') return 1 / (Math.abs(dx) / hw + Math.abs(dy) / hh);
  return Math.min(
    dx === 0 ? Number.POSITIVE_INFINITY : hw / Math.abs(dx),
    dy === 0 ? Number.POSITIVE_INFINITY : hh / Math.abs(dy),
  );
}

/**
 * @description The arrow's two endpoints, clipped to the shapes' borders (rectangle, ellipse or
 * diamond as fits the shape) instead of running centre to centre. `null` when the shapes sit on
 * top of each other so there is no gap to draw across.
 */
export function connectorEndpoints(
  from: ShapeBox,
  to: ShapeBox,
): { x1: number; y1: number; x2: number; y2: number } | null {
  const fromX = from.x + from.w / 2;
  const fromY = from.y + from.h / 2;
  const toX = to.x + to.w / 2;
  const toY = to.y + to.h / 2;
  const dx = toX - fromX;
  const dy = toY - fromY;
  if (dx === 0 && dy === 0) return null;
  const leave = borderFraction(from, dx, dy);
  const enter = borderFraction(to, dx, dy);
  if (leave + enter >= 1) return null;
  return {
    x1: fromX + dx * leave,
    y1: fromY + dy * leave,
    x2: toX - dx * enter,
    y2: toY - dy * enter,
  };
}
