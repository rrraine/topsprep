/**
 * Small draw.io model builder used by `build-extra-playground-questions.ts`. A diagram is a list
 * of nodes placed on a grid (`col`, `row`) and a list of edges between them; this file turns that
 * into an uncompressed `<mxGraphModel>` (the format `modelDiagramXml` stores). Everything here is
 * original — no exam content.
 */

export type NodeKind =
  | 'start'
  | 'end'
  | 'action'
  | 'decision'
  | 'bar'
  | 'state'
  | 'process'
  | 'terminator'
  | 'io'
  | 'data'
  | 'doc'
  | 'actor'
  | 'usecase'
  | 'component'
  | 'box'
  | 'cloud'
  | 'note'
  | 'frame'
  | 'lane'
  | 'class'
  | 'entity'
  | 'lifeline';

export interface GNode {
  id: string;
  kind: NodeKind;
  text?: string;
  /** Grid position of the node's CENTRE (fractions allowed). Ignored when `x`/`y` are given. */
  col?: number;
  row?: number;
  /** Absolute top-left in pixels (frames, lanes, bars). */
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  /** `class` / `entity`: attribute lines; `class`: operation lines. */
  attrs?: string[];
  ops?: string[];
}

export type EdgeStyle =
  | 'flow'
  | 'dashed'
  | 'line'
  | 'include'
  | 'extend'
  | 'inherit'
  | 'realize'
  | 'compose'
  | 'aggregate'
  | 'depend'
  | 'msg'
  | 'ret';

export type Card = 'one' | 'many' | 'zeroOne' | 'zeroMany';

export interface GEdge {
  from: string;
  to: string;
  text?: string;
  style?: EdgeStyle;
  /** Waypoints in grid coordinates (centres), for back-edges and long jumps. */
  via?: [number, number][];
  /** ERD: cardinality at the `from` and `to` ends (draws crow's-foot symbols). */
  er?: [Card, Card];
  /** Extra draw.io style, e.g. `exitX=1;exitY=0.5;`. */
  extra?: string;
}

const CW = 200;
const RH = 110;
const OX = 100;
const OY = 70;

const LABEL_BG = 'labelBackgroundColor=#ffffff;html=1;';

const EDGE_STYLE: Record<EdgeStyle, string> = {
  flow: `endArrow=block;endFill=1;${LABEL_BG}`,
  dashed: `dashed=1;endArrow=open;endSize=8;${LABEL_BG}`,
  line: `endArrow=none;${LABEL_BG}`,
  include: `dashed=1;endArrow=open;endSize=8;${LABEL_BG}`,
  extend: `dashed=1;endArrow=open;endSize=8;${LABEL_BG}`,
  inherit: `endArrow=block;endFill=0;endSize=12;${LABEL_BG}`,
  realize: `dashed=1;endArrow=block;endFill=0;endSize=12;${LABEL_BG}`,
  compose: `startArrow=diamondThin;startFill=1;startSize=14;endArrow=none;${LABEL_BG}`,
  aggregate: `startArrow=diamondThin;startFill=0;startSize=14;endArrow=none;${LABEL_BG}`,
  depend: `dashed=1;endArrow=open;endSize=8;${LABEL_BG}`,
  msg: `endArrow=block;endFill=1;verticalAlign=bottom;${LABEL_BG}`,
  ret: `dashed=1;endArrow=open;endSize=8;verticalAlign=bottom;${LABEL_BG}`,
};

const ER_END: Record<Card, string> = {
  one: 'ERmandOne',
  many: 'ERoneToMany',
  zeroOne: 'ERzeroToOne',
  zeroMany: 'ERzeroToMany',
};

const NODE_STYLE: Record<Exclude<NodeKind, 'class' | 'entity' | 'lifeline'>, string> = {
  start: 'ellipse;html=1;fillColor=#000000;verticalLabelPosition=bottom;verticalAlign=top;',
  end: 'shape=endState;html=1;fillColor=#000000;verticalLabelPosition=bottom;verticalAlign=top;',
  action: 'rounded=1;whiteSpace=wrap;html=1;arcSize=30;',
  decision: 'rhombus;whiteSpace=wrap;html=1;',
  bar: 'rounded=0;html=1;fillColor=#000000;',
  state: 'rounded=1;whiteSpace=wrap;html=1;arcSize=30;',
  process: 'rounded=0;whiteSpace=wrap;html=1;',
  terminator: 'rounded=1;whiteSpace=wrap;html=1;arcSize=50;',
  io: 'shape=parallelogram;perimeter=parallelogramPerimeter;whiteSpace=wrap;html=1;fixedSize=1;',
  data: 'shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;size=12;',
  doc: 'shape=document;whiteSpace=wrap;html=1;boundedLbl=1;',
  actor: 'shape=umlActor;verticalLabelPosition=bottom;verticalAlign=top;html=1;outlineConnect=0;',
  usecase: 'ellipse;whiteSpace=wrap;html=1;',
  component: 'shape=component;align=left;spacingLeft=36;rounded=0;whiteSpace=wrap;html=1;',
  box: 'rounded=0;whiteSpace=wrap;html=1;',
  cloud: 'ellipse;shape=cloud;whiteSpace=wrap;html=1;',
  note: 'shape=note;whiteSpace=wrap;html=1;size=14;align=left;',
  frame:
    'rounded=0;whiteSpace=wrap;html=1;fillColor=none;verticalAlign=top;fontStyle=1;align=center;',
  lane: 'swimlane;whiteSpace=wrap;html=1;startSize=26;fontStyle=1;',
};

const SIZE: Record<NodeKind, [number, number]> = {
  start: [30, 30],
  end: [34, 34],
  action: [150, 52],
  decision: [130, 76],
  bar: [140, 8],
  state: [140, 52],
  process: [150, 52],
  terminator: [140, 46],
  io: [160, 52],
  data: [110, 64],
  doc: [130, 60],
  actor: [30, 60],
  usecase: [160, 58],
  component: [160, 62],
  box: [150, 56],
  cloud: [150, 74],
  note: [170, 60],
  frame: [400, 300],
  lane: [400, 300],
  class: [170, 0],
  entity: [170, 0],
  lifeline: [100, 300],
};

/** Escapes text for use inside an XML attribute; `<br>` stays a line break. */
function esc(text: string): string {
  return text
    .split('<br>')
    .map((part) => part.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'))
    .join('<br>')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

interface Placed {
  node: GNode;
  x: number;
  y: number;
  w: number;
  h: number;
}

const HEAD = 26;
const LINE_H = 18;

function heightOf(node: GNode): number {
  if (node.h !== undefined) return node.h;
  if (node.kind === 'class' || node.kind === 'entity') {
    const attrs = (node.attrs?.length ?? 0) * LINE_H + 8;
    const ops = node.ops ? node.ops.length * LINE_H + 8 : 0;
    return HEAD + attrs + ops;
  }
  return SIZE[node.kind][1];
}

function place(node: GNode): Placed {
  const w = node.w ?? SIZE[node.kind][0];
  const h = heightOf(node);
  if (node.x !== undefined && node.y !== undefined) return { node, x: node.x, y: node.y, w, h };
  const cx = OX + (node.col ?? 0) * CW;
  const cy = OY + (node.row ?? 0) * RH;
  return { node, x: Math.round(cx - w / 2), y: Math.round(cy - h / 2), w, h };
}

/** A graph's problems, e.g. a dangling edge or two nodes drawn on top of each other. */
export function checkGraph(name: string, nodes: GNode[], edges: GEdge[]): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  for (const n of nodes) {
    if (ids.has(n.id)) problems.push(`${name}: duplicate node id ${n.id}`);
    ids.add(n.id);
  }
  for (const e of edges) {
    if (!ids.has(e.from)) problems.push(`${name}: edge from unknown node ${e.from}`);
    if (!ids.has(e.to)) problems.push(`${name}: edge to unknown node ${e.to}`);
  }
  const solid = nodes
    .filter((n) => !['frame', 'lane', 'lifeline', 'note'].includes(n.kind))
    .map(place);
  for (let i = 0; i < solid.length; i += 1) {
    for (let j = i + 1; j < solid.length; j += 1) {
      const a = solid[i]!;
      const b = solid[j]!;
      const overlap =
        a.x < b.x + b.w - 4 && b.x < a.x + a.w - 4 && a.y < b.y + b.h - 4 && b.y < a.y + a.h - 4;
      // A container (lane/frame) may hold others; two real shapes may not overlap.
      if (overlap) problems.push(`${name}: ${a.node.id} overlaps ${b.node.id}`);
    }
  }
  return problems;
}

let edgeCounter = 0;

/** Serialises a graph into an uncompressed draw.io `<mxGraphModel>`. */
export function graph(nodes: GNode[], edges: GEdge[]): string {
  const out = [
    '<mxGraphModel dx="1000" dy="700" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="1100" pageHeight="850" math="0" shadow="0">',
    '<root>',
    '<mxCell id="0"/>',
    '<mxCell id="1" parent="0"/>',
  ];
  const vertex = (
    id: string,
    value: string,
    style: string,
    x: number,
    y: number,
    w: number,
    h: number,
    parent = '1',
  ): void => {
    out.push(
      `<mxCell id="${id}" value="${esc(value)}" style="${style}" vertex="1" parent="${parent}"><mxGeometry x="${x}" y="${y}" width="${w}" height="${h}" as="geometry"/></mxCell>`,
    );
  };
  // Containers first so they sit behind everything else.
  const ordered = [
    ...nodes.filter((n) => n.kind === 'frame' || n.kind === 'lane'),
    ...nodes.filter((n) => n.kind !== 'frame' && n.kind !== 'lane'),
  ];
  const compartment =
    'text;html=1;strokeColor=#000000;fillColor=none;align=left;verticalAlign=top;spacingLeft=6;whiteSpace=wrap;';
  for (const n of ordered) {
    const p = place(n);
    if (n.kind === 'class' || n.kind === 'entity') {
      vertex(
        n.id,
        n.text ?? n.id,
        'swimlane;fontStyle=1;childLayout=stackLayout;horizontal=1;startSize=26;html=1;collapsible=0;',
        p.x,
        p.y,
        p.w,
        p.h,
      );
      const attrH = (n.attrs?.length ?? 0) * LINE_H + 8;
      vertex(`${n.id}a`, (n.attrs ?? []).join('<br>'), compartment, 0, HEAD, p.w, attrH, n.id);
      if (n.ops) {
        vertex(
          `${n.id}o`,
          n.ops.join('<br>'),
          compartment,
          0,
          HEAD + attrH,
          p.w,
          n.ops.length * LINE_H + 8,
          n.id,
        );
      }
      continue;
    }
    if (n.kind === 'lifeline') {
      vertex(
        n.id,
        n.text ?? n.id,
        'shape=umlLifeline;perimeter=lifelinePerimeter;whiteSpace=wrap;html=1;container=0;dropTarget=0;collapsible=0;recursiveResize=0;outlineConnect=0;portConstraint=eastwest;',
        p.x,
        p.y,
        p.w,
        p.h,
      );
      continue;
    }
    vertex(n.id, n.text ?? '', NODE_STYLE[n.kind], p.x, p.y, p.w, p.h);
  }
  const byId = new Map(nodes.map((n) => [n.id, place(n)]));
  const centre = (col: number, row: number): [number, number] => [OX + col * CW, OY + row * RH];
  for (const e of edges) {
    edgeCounter += 1;
    let style = EDGE_STYLE[e.style ?? 'flow'];
    if (e.er) {
      style = `endArrow=${ER_END[e.er[1]]};startArrow=${ER_END[e.er[0]]};endFill=0;startFill=0;endSize=12;startSize=12;${LABEL_BG}`;
    }
    if (e.extra) style += e.extra;
    const label =
      e.style === 'include'
        ? `<<include>>${e.text ? ` ${e.text}` : ''}`
        : e.style === 'extend'
          ? '<<extend>>'
          : (e.text ?? '');
    const points = e.via?.length
      ? `<Array as="points">${e.via
          .map(([c, r]) => {
            const [x, y] = centre(c, r);
            return `<mxPoint x="${x}" y="${y}"/>`;
          })
          .join('')}</Array>`
      : '';
    if (!byId.has(e.from) || !byId.has(e.to))
      throw new Error(`Edge ${e.from}->${e.to} is dangling`);
    out.push(
      `<mxCell id="ed${edgeCounter}" value="${esc(label)}" style="${style}" edge="1" parent="1" source="${e.from}" target="${e.to}"><mxGeometry relative="1" as="geometry">${points}</mxGeometry></mxCell>`,
    );
  }
  out.push('</root>', '</mxGraphModel>');
  return out.join('\n');
}

/** Sequence diagram message. */
export interface SeqMsg {
  from: string;
  to: string;
  text: string;
  ret?: boolean;
}

/** Sequence diagram: lifelines left to right, messages top to bottom, numbered. */
export function sequence(lifelines: { id: string; name: string }[], messages: SeqMsg[]): string {
  const top = 20;
  const first = 110;
  const step = 46;
  const height = first - top + messages.length * step + 30;
  const my = (i: number): number => first + i * step;
  const cx = (id: string): number => 40 + lifelines.findIndex((l) => l.id === id) * 190 + 50;
  const cells = lifelines
    .map(
      (l, i) =>
        `<mxCell id="${l.id}" value="${esc(l.name)}" style="shape=umlLifeline;perimeter=lifelinePerimeter;whiteSpace=wrap;html=1;container=0;dropTarget=0;collapsible=0;recursiveResize=0;outlineConnect=0;portConstraint=eastwest;" vertex="1" parent="1"><mxGeometry x="${40 + i * 190}" y="${top}" width="100" height="${height}" as="geometry"/></mxCell>`,
    )
    .join('\n');
  const links = messages
    .map((m, i) => {
      edgeCounter += 1;
      const frac = ((my(i) - top) / height).toFixed(4);
      const text = esc(`${i + 1}: ${m.text}`);
      if (m.from === m.to) {
        const frac2 = ((my(i) + 22 - top) / height).toFixed(4);
        const x = cx(m.from) + 50;
        return `<mxCell id="ed${edgeCounter}" value="${text}" style="${EDGE_STYLE.msg}align=left;exitX=0.5;exitY=${frac};exitDx=0;exitDy=0;entryX=0.5;entryY=${frac2};entryDx=0;entryDy=0;" edge="1" parent="1" source="${m.from}" target="${m.to}"><mxGeometry relative="1" as="geometry"><Array as="points"><mxPoint x="${x}" y="${my(i)}"/><mxPoint x="${x}" y="${my(i) + 22}"/></Array></mxGeometry></mxCell>`;
      }
      const c = `exitX=0.5;exitY=${frac};exitDx=0;exitDy=0;entryX=0.5;entryY=${frac};entryDx=0;entryDy=0;`;
      return `<mxCell id="ed${edgeCounter}" value="${text}" style="${m.ret ? EDGE_STYLE.ret : EDGE_STYLE.msg}${c}" edge="1" parent="1" source="${m.from}" target="${m.to}"><mxGeometry relative="1" as="geometry"/></mxCell>`;
    })
    .join('\n');
  return [
    '<mxGraphModel dx="1000" dy="700" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="1100" pageHeight="850" math="0" shadow="0">',
    '<root>',
    '<mxCell id="0"/>',
    '<mxCell id="1" parent="0"/>',
    cells,
    links,
    '</root>',
    '</mxGraphModel>',
  ].join('\n');
}
