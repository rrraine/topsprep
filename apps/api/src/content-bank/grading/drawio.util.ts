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
    .replace(/<[^>]*>/g, ' ');
  return decodeEntities(html).replace(/\s+/g, ' ').trim();
}

function readAttributes(fragment: string): Map<string, string> {
  const attributes = new Map<string, string>();
  for (const match of fragment.matchAll(/([\w:-]+)="([^"]*)"/g)) {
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
 * Uncompressed files carry an `<mxGraphModel>` inline instead — returned as-is.
 */
function expandDiagramPages(xml: string): string {
  if (xml.includes('<mxGraphModel')) return xml;
  const pages = [...xml.matchAll(/<diagram\b[^>]*>([\s\S]*?)<\/diagram>/g)];
  return pages
    .map((page) => {
      const encoded = (page[1] ?? '').trim();
      try {
        // Capped output: a tiny student-supplied payload must not inflate into a huge buffer.
        return decodeURIComponent(
          inflateRawSync(Buffer.from(encoded, 'base64'), {
            maxOutputLength: MAX_INFLATED_BYTES,
          }).toString('utf8'),
        );
      } catch {
        return '';
      }
    })
    .join('\n');
}

/**
 * @description Extracts the labelled vertices and connecting edges from a draw.io (mxGraph) XML
 * export, compressed or not. Cells wrapped in `<object>`/`<UserObject>` (draw.io's form for cells
 * with custom properties) take their id/label from the wrapper. Edges whose ends aren't attached to
 * a vertex are dropped — a dangling arrow carries no relationship.
 */
export function parseDrawioXml(xml: string): DiagramGraph {
  const model = expandDiagramPages(xml);
  const nodes = new Map<string, DiagramNode>();
  const edges: DiagramEdge[] = [];

  const cellPattern =
    /<(object|UserObject)\b([^>]*)>\s*<mxCell\b([^>]*?)\/?>|<mxCell\b([^>]*?)\/?>/g;
  for (const match of model.matchAll(cellPattern)) {
    const wrapper = match[2] ? readAttributes(match[2]) : null;
    const cell = readAttributes(match[3] ?? match[4] ?? '');
    const id = wrapper?.get('id') ?? cell.get('id');
    if (!id) continue;

    const label = toPlainLabel(wrapper?.get('label') ?? cell.get('value') ?? '');
    const style = cell.get('style') ?? '';

    if (cell.get('edge') === '1') {
      const source = cell.get('source');
      const target = cell.get('target');
      if (source && target && edges.length < MAX_EDGES) {
        edges.push({
          source,
          target,
          label,
          startArrow: styleValue(style, 'startArrow'),
          endArrow: styleValue(style, 'endArrow'),
        });
      }
    } else if (cell.get('vertex') === '1' && nodes.size < MAX_NODES) {
      nodes.set(id, { id, label, shape: styleShape(style) });
    }
  }

  return {
    nodes: [...nodes.values()],
    edges: edges.filter((edge) => nodes.has(edge.source) && nodes.has(edge.target)),
  };
}

/**
 * @description Condenses a parsed diagram into Mermaid-flavoured text for the AI grader — the
 * spec's "convert to Mermaid" step. Shapes and arrowheads ride along as `%%` comments since they
 * carry the notation (actor vs. use case, inheritance vs. association) the rubric scores.
 */
export function diagramToMermaid(graph: DiagramGraph): string {
  const alias = new Map(graph.nodes.map((node, index) => [node.id, `n${index + 1}`]));
  const quote = (text: string): string => text.replace(/"/g, "'");

  const lines = ['flowchart LR'];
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
