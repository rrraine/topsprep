import { inflateRawSync } from 'node:zlib';

// Keeps the condensed diagram (and so the grading prompt) bounded on a pathological submission —
// far past any diagram a TOPCIT task asks for.
const MAX_NODES = 200;
const MAX_EDGES = 400;
/** Largest decompressed draw.io page accepted (compressed diagrams only). */
const MAX_INFLATED_BYTES = 2_000_000;

interface DiagramNode {
  id: string;
  label: string;
  shape: string | null;
}

interface DiagramEdge {
  source: string;
  target: string;
  label: string;
  /** draw.io arrowheads — carry UML meaning (block = inheritance, diamond = composition, …). */
  startArrow: string | null;
  endArrow: string | null;
}

export interface DiagramGraph {
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}

const XML_ENTITIES: Record<string, string> = {
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&apos;': "'",
  '&nbsp;': ' ',
};

function decodeEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/&(lt|gt|quot|apos|nbsp);/g, (entity) => XML_ENTITIES[entity] ?? entity)
    .replace(/&amp;/g, '&');
}

/** A cell's `value` is XML-escaped and often itself HTML (`<b>Customer</b><br>…`) — unescape the
 *  attribute, strip the HTML tags, then unescape the HTML's own entities (`&nbsp;`, `&amp;`). */
function toPlainLabel(raw: string): string {
  const html = decodeEntities(raw)
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^<>]*>/g, ' ');
  return decodeEntities(html).replace(/\s+/g, ' ').trim();
}

function readAttributes(fragment: string): Map<string, string> {
  const attributes = new Map<string, string>();
  // The lookbehind keeps every start at a name boundary, so a long run of name characters is
  // scanned once rather than once per position.
  for (const match of fragment.matchAll(/(?<![\w:-])([\w:-]+)="([^"]*)"/g)) {
    attributes.set(match[1] ?? '', match[2] ?? '');
  }
  return attributes;
}

function styleValue(style: string, key: string): string | null {
  for (const part of style.split(';')) {
    const [name, value] = part.split('=');
    if (name === key && value) return value;
  }
  return null;
}

/** The shape a style describes — `shape=umlActor`, or a bare leading token like `ellipse`/`swimlane`. */
function styleShape(style: string): string | null {
  const explicit = styleValue(style, 'shape');
  if (explicit) return explicit;
  const first = style.split(';')[0] ?? '';
  return first && !first.includes('=') ? first : null;
}

/**
 * draw.io's "compressed" format stores each page as base64(deflateRaw(encodeURIComponent(xml))).
 * Uncompressed files carry an `<mxGraphModel>` inline instead — returned as-is. Pages are found
 * with an `indexOf` scan (never a backtracking regex) so a crafted file costs linear time, and the
 * decompressed size is capped across ALL pages together.
 */
function expandDiagramPages(xml: string): string {
  if (xml.includes('<mxGraphModel')) return xml;
  const decoded: string[] = [];
  let inflatedTotal = 0;
  let from = 0;
  for (;;) {
    const open = xml.indexOf('<diagram', from);
    if (open === -1) break;
    const next = xml.charAt(open + 8);
    if (/\w/.test(next)) {
      from = open + 8;
      continue;
    }
    const openEnd = xml.indexOf('>', open);
    if (openEnd === -1) break;
    const close = xml.indexOf('</diagram>', openEnd);
    if (close === -1) break;
    from = close + 10;

    const remaining = MAX_INFLATED_BYTES - inflatedTotal;
    if (remaining <= 0) break;
    const encoded = xml.slice(openEnd + 1, close).trim();
    try {
      // Capped output: a tiny student-supplied payload must not inflate into a huge buffer.
      const inflated = inflateRawSync(Buffer.from(encoded, 'base64'), {
        maxOutputLength: remaining,
      });
      inflatedTotal += inflated.length;
      decoded.push(decodeURIComponent(inflated.toString('utf8')));
    } catch (error) {
      // A corrupt page is skipped. One that overflows the remaining budget ends collection.
      if ((error as { code?: string }).code === 'ERR_BUFFER_TOO_LARGE') break;
    }
  }
  return decoded.join('\n');
}

interface RawCell {
  wrapper: string | null;
  cell: string;
}

/** Longest tag (attributes included) the scanner reads; anything longer is not a real draw.io cell. */
const MAX_TAG_LENGTH = 20_000;
/** Longest label text condensed — far past any shape caption, and bounds the tag-strip cost. */
const MAX_LABEL_LENGTH = 5_000;

/** Reads one tag starting at `<` — returns its name, attribute text and end index, or null. */
function readTag(
  model: string,
  start: number,
): { name: string; attrs: string; end: number } | null {
  const end = model.indexOf('>', start);
  if (end === -1) return null;
  const inner = model.slice(start + 1, end);
  const name = /^\w+/.exec(inner)?.[0] ?? '';
  const attrs = inner.slice(name.length).replace(/\/\s*$/, '');
  return { name, attrs, end };
}

/**
 * Linear scan for `<mxCell>` tags and `<object>`/`<UserObject>` wrappers directly followed by one.
 * An unclosed tag ends the scan (no later `>` exists), so each position is read at most once.
 */
function scanCells(model: string): RawCell[] {
  const cells: RawCell[] = [];
  let i = model.indexOf('<');
  while (i !== -1) {
    const tag = readTag(model, i);
    if (!tag) break;
    let next = tag.end + 1;
    if (tag.attrs.length <= MAX_TAG_LENGTH) {
      if (tag.name === 'mxCell') {
        cells.push({ wrapper: null, cell: tag.attrs });
      } else if (tag.name === 'object' || tag.name === 'UserObject') {
        let j = tag.end + 1;
        while (j < model.length && /\s/.test(model.charAt(j))) j++;
        if (model.charAt(j) === '<') {
          const inner = readTag(model, j);
          if (inner?.name === 'mxCell' && inner.attrs.length <= MAX_TAG_LENGTH) {
            cells.push({ wrapper: tag.attrs, cell: inner.attrs });
            next = inner.end + 1;
          }
        }
      }
    }
    i = model.indexOf('<', next);
  }
  return cells;
}

let lastParsed: { xml: string; graph: DiagramGraph } | null = null;

/**
 * @description Extracts the labelled vertices and connecting edges from a draw.io (mxGraph) XML
 * export, compressed or not. Cells wrapped in `<object>`/`<UserObject>` (draw.io's form for cells
 * with custom properties) take their id/label from the wrapper. Edges whose ends aren't attached to
 * a vertex are dropped — a dangling arrow carries no relationship. Runs in linear time on any input,
 * and the last result is remembered so a submission validated then graded parses once.
 */
export function parseDrawioXml(xml: string): DiagramGraph {
  if (lastParsed?.xml === xml) return lastParsed.graph;
  const model = expandDiagramPages(xml);
  const nodes = new Map<string, DiagramNode>();
  const edges: DiagramEdge[] = [];

  for (const raw of scanCells(model)) {
    const wrapper = raw.wrapper !== null ? readAttributes(raw.wrapper) : null;
    const cell = readAttributes(raw.cell);
    const id = wrapper?.get('id') ?? cell.get('id');
    if (!id) continue;

    const isEdge = cell.get('edge') === '1';
    const isVertex = !isEdge && cell.get('vertex') === '1';
    if (isEdge ? edges.length >= MAX_EDGES : !isVertex || nodes.size >= MAX_NODES) continue;

    const label = toPlainLabel(
      (wrapper?.get('label') ?? cell.get('value') ?? '').slice(0, MAX_LABEL_LENGTH),
    );
    const style = cell.get('style') ?? '';

    if (isEdge) {
      const source = cell.get('source');
      const target = cell.get('target');
      if (source && target) {
        edges.push({
          source,
          target,
          label,
          startArrow: styleValue(style, 'startArrow'),
          endArrow: styleValue(style, 'endArrow'),
        });
      }
    } else {
      nodes.set(id, { id, label, shape: styleShape(style) });
    }
  }

  const graph = {
    nodes: [...nodes.values()],
    edges: edges.filter((edge) => nodes.has(edge.source) && nodes.has(edge.target)),
  };
  lastParsed = { xml, graph };
  return graph;
}

/**
 * @description Condenses a parsed diagram into Mermaid-flavoured text for the AI grader — the
 * spec's "convert to Mermaid" step. Shapes and arrowheads ride along as `%%` comments since they
 * carry the notation (actor vs. use case, inheritance vs. association) the rubric scores.
 */
export function diagramToMermaid(graph: DiagramGraph): string {
  const alias = new Map(graph.nodes.map((node, index) => [node.id, `n${index + 1}`]));
  const quote = (text: string): string => text.replace(/"/g, "'");

  // `graph` + a note, not `flowchart`: the AI read a `flowchart` header as the student's diagram
  // type and marked correct class/use-case diagrams down for "wrong notation".
  const lines = [
    '%% Generic node/edge listing of a draw.io diagram. It is NOT a flowchart: the diagram type is',
    '%% whatever the question asks for. Judge notation from the shape and arrow comments.',
    'graph LR',
  ];
  for (const node of graph.nodes) {
    const name = alias.get(node.id) ?? node.id;
    lines.push(`  ${name}["${quote(node.label || '(unlabelled)')}"]`);
    if (node.shape) lines.push(`  %% ${name} shape: ${node.shape}`);
  }
  for (const edge of graph.edges) {
    const from = alias.get(edge.source) ?? edge.source;
    const to = alias.get(edge.target) ?? edge.target;
    lines.push(edge.label ? `  ${from} -->|"${quote(edge.label)}"| ${to}` : `  ${from} --> ${to}`);
    if (edge.startArrow || edge.endArrow) {
      lines.push(
        `  %% ${from}->${to} arrows: start=${edge.startArrow ?? 'none'} end=${edge.endArrow ?? 'none'}`,
      );
    }
  }
  return lines.join('\n');
}
