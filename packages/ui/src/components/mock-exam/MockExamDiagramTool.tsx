'use client';

import { useId, useRef, useState } from 'react';
import { PbSelect } from '../pebble/PbSelect';
import { DiagramGlyph, DockHeader } from './MockExamToolDock';
import {
  DIAGRAM_TYPES,
  FILL_OPTIONS,
  PALETTE,
  SHAPE_SPECS,
  connectorEndpoints,
  drawShape,
  splitText,
  textRegions,
  type DiagramType,
  type FillToken,
  type ShapeKind,
} from './diagram-shapes';

const CANVAS_WIDTH = 1600;
const CANVAS_HEIGHT = 900;
const GRID_SIZE = 10;
const MIN_SHAPE_SIZE = 10;
const MAX_SHAPE_SIZE = 800;
const STROKE_WIDTH = 1.5;

const ZOOM_MIN = 50;
const ZOOM_MAX = 200;
const ZOOM_STEP = 10;
const ZOOM_DEFAULT = 100;

/** Palette tile preview box, in px. */
const PREVIEW_SIZE = 32;

interface DiagramShape {
  id: number;
  kind: ShapeKind;
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  fill: FillToken;
}

interface DiagramLine {
  id: number;
  from: number;
  to: number;
  dashed: boolean;
  arrow: boolean;
}

/** One diagram's work. Each diagram type keeps its own, so switching types and back keeps it. */
interface DiagramDoc {
  shapes: DiagramShape[];
  lines: DiagramLine[];
}

type Selection = { kind: 'shape' | 'line'; id: number } | null;

interface DragState {
  mode: 'move' | 'resize';
  type: DiagramType;
  id: number;
  startX: number;
  startY: number;
  originX: number;
  originY: number;
  originW: number;
  originH: number;
}

const EMPTY_DOC: DiagramDoc = { shapes: [], lines: [] };

function emptyDocs(): Record<DiagramType, DiagramDoc> {
  return Object.fromEntries(DIAGRAM_TYPES.map(({ id }) => [id, EMPTY_DOC])) as Record<
    DiagramType,
    DiagramDoc
  >;
}

const snap = (value: number): number => Math.round(value / GRID_SIZE) * GRID_SIZE;
const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

const fillClassOf = (token: FillToken): string =>
  FILL_OPTIONS.find((option) => option.id === token)?.svgClass ?? 'fill-pb-surface';

const TOOLBAR_PILL =
  'flex h-[34px] shrink-0 items-center rounded-full border border-pb-border bg-pb-surface text-[12px] font-semibold whitespace-nowrap text-pb-ink transition-colors duration-200';

export interface MockExamDiagramToolProps {
  onClose: () => void;
}

/**
 * @description The Mock Exam's docked Diagram tool, modelled on draw.io's editor: a toolbar (type
 * dropdown, zoom 50–200%, Connector toggle, Clear), a shapes palette with live previews for the
 * chosen diagram type, a scrollable 1600×900 grid canvas, and a Format panel. Shapes drag with
 * 10px snap, resize from a corner handle, and are removed with Delete/Backspace; in Connector mode
 * two clicks draw an arrow clipped to the shapes' borders. Each diagram type keeps its own shapes
 * and lines. A working pad — nothing here is saved, submitted or graded.
 * @param props - Close handler.
 */
export function MockExamDiagramTool({ onClose }: MockExamDiagramToolProps): React.JSX.Element {
  const markerId = `${useId().replace(/:/g, '')}-arrow`;
  const [diagramType, setDiagramType] = useState<DiagramType>('activity');
  const [docs, setDocs] = useState<Record<DiagramType, DiagramDoc>>(emptyDocs);
  const [zoom, setZoom] = useState(ZOOM_DEFAULT);
  const [connectorMode, setConnectorMode] = useState(false);
  const [pendingFrom, setPendingFrom] = useState<number | null>(null);
  const [selection, setSelection] = useState<Selection>(null);
  const [showGrid, setShowGrid] = useState(true);

  const scrollRef = useRef<HTMLDivElement>(null);
  const drag = useRef<DragState | null>(null);
  const nextId = useRef(1);
  const addCount = useRef(0);

  const doc = docs[diagramType];
  const scale = zoom / 100;
  const selectedShape =
    selection?.kind === 'shape' ? doc.shapes.find((shape) => shape.id === selection.id) : undefined;
  const selectedLine =
    selection?.kind === 'line' ? doc.lines.find((line) => line.id === selection.id) : undefined;
  const typeLabel = DIAGRAM_TYPES.find((entry) => entry.id === diagramType)?.label ?? '';

  function patchDoc(type: DiagramType, update: (current: DiagramDoc) => DiagramDoc): void {
    setDocs((current) => ({ ...current, [type]: update(current[type]) }));
  }

  function patchShape(id: number, patch: Partial<DiagramShape>): void {
    patchDoc(diagramType, (current) => ({
      ...current,
      shapes: current.shapes.map((shape) => (shape.id === id ? { ...shape, ...patch } : shape)),
    }));
  }

  function patchLine(id: number, patch: Partial<DiagramLine>): void {
    patchDoc(diagramType, (current) => ({
      ...current,
      lines: current.lines.map((line) => (line.id === id ? { ...line, ...patch } : line)),
    }));
  }

  function changeType(next: DiagramType): void {
    setDiagramType(next);
    setSelection(null);
    setPendingFrom(null);
  }

  function changeZoom(delta: number): void {
    setZoom((current) => clamp(current + delta, ZOOM_MIN, ZOOM_MAX));
  }

  function addShape(kind: ShapeKind): void {
    const spec = SHAPE_SPECS[kind];
    const view = scrollRef.current;
    // Drop it inside the visible part of the canvas, staggered so repeated clicks don't stack.
    const stagger = (addCount.current++ % 6) * 20;
    const shape: DiagramShape = {
      id: nextId.current++,
      kind,
      x: clamp(snap((view?.scrollLeft ?? 0) / scale + 40 + stagger), 0, CANVAS_WIDTH - spec.w),
      y: clamp(snap((view?.scrollTop ?? 0) / scale + 40 + stagger), 0, CANVAS_HEIGHT - spec.h),
      w: spec.w,
      h: spec.h,
      text: spec.text,
      fill: spec.fill,
    };
    patchDoc(diagramType, (current) => ({
      ...current,
      shapes: spec.behind ? [shape, ...current.shapes] : [...current.shapes, shape],
    }));
    setSelection({ kind: 'shape', id: shape.id });
  }

  function deleteSelection(): void {
    if (!selection) return;
    patchDoc(diagramType, (current) =>
      selection.kind === 'shape'
        ? {
            shapes: current.shapes.filter((shape) => shape.id !== selection.id),
            lines: current.lines.filter(
              (line) => line.from !== selection.id && line.to !== selection.id,
            ),
          }
        : { ...current, lines: current.lines.filter((line) => line.id !== selection.id) },
    );
    setSelection(null);
  }

  function duplicateSelectedShape(): void {
    if (!selectedShape) return;
    const copy: DiagramShape = {
      ...selectedShape,
      id: nextId.current++,
      x: clamp(selectedShape.x + 20, 0, CANVAS_WIDTH - selectedShape.w),
      y: clamp(selectedShape.y + 20, 0, CANVAS_HEIGHT - selectedShape.h),
    };
    patchDoc(diagramType, (current) => ({ ...current, shapes: [...current.shapes, copy] }));
    setSelection({ kind: 'shape', id: copy.id });
  }

  function reorderSelectedShape(position: 'front' | 'back'): void {
    if (!selectedShape) return;
    patchDoc(diagramType, (current) => {
      const others = current.shapes.filter((shape) => shape.id !== selectedShape.id);
      return {
        ...current,
        shapes: position === 'front' ? [...others, selectedShape] : [selectedShape, ...others],
      };
    });
  }

  function clearDiagram(): void {
    patchDoc(diagramType, () => EMPTY_DOC);
    setSelection(null);
    setPendingFrom(null);
  }

  // --- Canvas pointer handling -----------------------------------------------------------------

  function focusCanvas(): void {
    scrollRef.current?.focus({ preventScroll: true });
  }

  function handleShapePointerDown(
    event: React.PointerEvent<SVGGElement>,
    shape: DiagramShape,
  ): void {
    event.stopPropagation();
    focusCanvas();
    if (connectorMode) {
      if (pendingFrom === null) {
        setPendingFrom(shape.id);
      } else if (pendingFrom === shape.id) {
        setPendingFrom(null);
      } else {
        const line: DiagramLine = {
          id: nextId.current++,
          from: pendingFrom,
          to: shape.id,
          dashed: false,
          arrow: true,
        };
        patchDoc(diagramType, (current) => ({ ...current, lines: [...current.lines, line] }));
        setPendingFrom(null);
        setSelection({ kind: 'line', id: line.id });
      }
      return;
    }
    setSelection({ kind: 'shape', id: shape.id });
    drag.current = {
      mode: 'move',
      type: diagramType,
      id: shape.id,
      startX: event.clientX,
      startY: event.clientY,
      originX: shape.x,
      originY: shape.y,
      originW: shape.w,
      originH: shape.h,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handleResizePointerDown(
    event: React.PointerEvent<SVGRectElement>,
    shape: DiagramShape,
  ): void {
    event.stopPropagation();
    focusCanvas();
    drag.current = {
      mode: 'resize',
      type: diagramType,
      id: shape.id,
      startX: event.clientX,
      startY: event.clientY,
      originX: shape.x,
      originY: shape.y,
      originW: shape.w,
      originH: shape.h,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handleCanvasPointerMove(event: React.PointerEvent<SVGSVGElement>): void {
    const active = drag.current;
    if (!active) return;
    const dx = (event.clientX - active.startX) / scale;
    const dy = (event.clientY - active.startY) / scale;
    const patch: Partial<DiagramShape> =
      active.mode === 'move'
        ? {
            x: clamp(snap(active.originX + dx), 0, CANVAS_WIDTH - active.originW),
            y: clamp(snap(active.originY + dy), 0, CANVAS_HEIGHT - active.originH),
          }
        : {
            w: clamp(snap(active.originW + dx), MIN_SHAPE_SIZE, CANVAS_WIDTH - active.originX),
            h: clamp(snap(active.originH + dy), MIN_SHAPE_SIZE, CANVAS_HEIGHT - active.originY),
          };
    patchDoc(active.type, (current) => ({
      ...current,
      shapes: current.shapes.map((shape) =>
        shape.id === active.id ? { ...shape, ...patch } : shape,
      ),
    }));
  }

  function endDrag(): void {
    drag.current = null;
  }

  function handleBackgroundPointerDown(): void {
    focusCanvas();
    setSelection(null);
    setPendingFrom(null);
  }

  function handleCanvasKeyDown(event: React.KeyboardEvent<HTMLDivElement>): void {
    if (event.key === 'Delete' || event.key === 'Backspace') {
      if (!selection) return;
      event.preventDefault();
      deleteSelection();
    } else if (event.key === 'Escape') {
      setSelection(null);
      setPendingFrom(null);
    }
  }

  // --- Render ----------------------------------------------------------------------------------

  const shapeById = new Map(doc.shapes.map((shape) => [shape.id, shape]));

  return (
    <>
      <DockHeader icon={<DiagramGlyph className="size-4" />} title="Diagram" onClose={onClose}>
        <PbSelect
          size={38}
          aria-label="Diagram type"
          value={diagramType}
          onChange={(value) => changeType(value as DiagramType)}
          options={DIAGRAM_TYPES.map((entry) => ({ value: entry.id, label: entry.label }))}
        />
        <div role="group" aria-label="Zoom" className={`${TOOLBAR_PILL} gap-1 px-1`}>
          <button
            type="button"
            aria-label="Zoom out"
            disabled={zoom <= ZOOM_MIN}
            onClick={() => changeZoom(-ZOOM_STEP)}
            className="flex size-7 items-center justify-center rounded-full text-[15px] hover:bg-pb-surface-3 disabled:opacity-35 disabled:hover:bg-transparent"
          >
            −
          </button>
          <span className="w-11 text-center tabular-nums">{zoom}%</span>
          <button
            type="button"
            aria-label="Zoom in"
            disabled={zoom >= ZOOM_MAX}
            onClick={() => changeZoom(ZOOM_STEP)}
            className="flex size-7 items-center justify-center rounded-full text-[15px] hover:bg-pb-surface-3 disabled:opacity-35 disabled:hover:bg-transparent"
          >
            +
          </button>
        </div>
        <button
          type="button"
          aria-pressed={connectorMode}
          onClick={() => {
            setConnectorMode((current) => !current);
            setPendingFrom(null);
          }}
          className={`${TOOLBAR_PILL} px-4 hover:border-pb-ink ${
            connectorMode ? 'border-pb-ink bg-pb-green-50' : ''
          }`}
        >
          Connector
        </button>
        <span className="flex-1" />
        <button
          type="button"
          onClick={clearDiagram}
          disabled={doc.shapes.length === 0 && doc.lines.length === 0}
          className="h-8 shrink-0 rounded-full border-[1.5px] border-pb-red-600 bg-pb-surface px-4 text-[12px] font-semibold text-pb-red-600 transition-colors duration-200 hover:bg-pb-red-50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-pb-surface"
        >
          Clear
        </button>
      </DockHeader>

      <div className="grid min-h-0 flex-1 grid-cols-[172px_minmax(0,1fr)_208px]">
        {/* Shapes palette */}
        <div className="flex min-h-0 flex-col gap-3 overflow-auto border-r border-pb-border p-3">
          <p className="flex items-center gap-1 text-[11px] font-bold text-pb-ink">
            <span aria-hidden="true" className="text-[9px] text-pb-muted">
              ▾
            </span>
            {typeLabel}
          </p>
          <div className="grid grid-cols-3 gap-1">
            {PALETTE[diagramType].map((kind) => (
              <PaletteTile key={kind} kind={kind} onAdd={() => addShape(kind)} />
            ))}
          </div>
          <p className="text-[11px] leading-snug text-pb-muted">
            Click a shape to add it. Drag to move; use Connector to link two shapes.
          </p>
        </div>

        {/* Canvas */}
        <div
          ref={scrollRef}
          tabIndex={0}
          onKeyDown={handleCanvasKeyDown}
          aria-label="Diagram canvas"
          className="min-h-0 overflow-auto bg-pb-surface-2 outline-none"
        >
          <svg
            width={CANVAS_WIDTH * scale}
            height={CANVAS_HEIGHT * scale}
            viewBox={`0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            className={`block touch-none select-none ${connectorMode ? 'cursor-crosshair' : ''}`}
          >
            <defs>
              <pattern
                id={`${markerId}-grid`}
                width={GRID_SIZE}
                height={GRID_SIZE}
                patternUnits="userSpaceOnUse"
              >
                <path
                  d={`M${GRID_SIZE} 0 H0 V${GRID_SIZE}`}
                  fill="none"
                  stroke="rgba(53,53,53,0.09)"
                  strokeWidth={1}
                />
              </pattern>
              <marker
                id={markerId}
                viewBox="0 0 10 8"
                refX="9"
                refY="4"
                markerWidth="10"
                markerHeight="8"
                orient="auto-start-reverse"
              >
                <path d="M0 0 L10 4 L0 8 z" className="fill-pb-ink" />
              </marker>
            </defs>
            <rect
              width={CANVAS_WIDTH}
              height={CANVAS_HEIGHT}
              className="fill-pb-surface-2"
              onPointerDown={handleBackgroundPointerDown}
            />
            {showGrid ? (
              <rect
                width={CANVAS_WIDTH}
                height={CANVAS_HEIGHT}
                fill={`url(#${markerId}-grid)`}
                pointerEvents="none"
              />
            ) : null}

            {doc.shapes.map((shape) => {
              const selected = selection?.kind === 'shape' && selection.id === shape.id;
              const pending = pendingFrom === shape.id;
              return (
                <g
                  key={shape.id}
                  transform={`translate(${shape.x} ${shape.y})`}
                  onPointerDown={(event) => handleShapePointerDown(event, shape)}
                  className={connectorMode ? 'cursor-crosshair' : 'cursor-move'}
                >
                  {drawShape(shape.kind, shape.w, shape.h, fillClassOf(shape.fill), STROKE_WIDTH)}
                  <ShapeText shape={shape} />
                  {selected || pending ? (
                    <rect
                      x={-3}
                      y={-3}
                      width={shape.w + 6}
                      height={shape.h + 6}
                      fill="none"
                      strokeWidth={1}
                      strokeDasharray="4 3"
                      pointerEvents="none"
                      className={pending ? 'stroke-pb-green-700' : 'stroke-pb-ink'}
                    />
                  ) : null}
                </g>
              );
            })}

            {doc.lines.map((line) => {
              const from = shapeById.get(line.from);
              const to = shapeById.get(line.to);
              if (!from || !to) return null;
              const points = connectorEndpoints(from, to);
              if (!points) return null;
              const selected = selection?.kind === 'line' && selection.id === line.id;
              return (
                <g
                  key={line.id}
                  onPointerDown={(event) => {
                    event.stopPropagation();
                    focusCanvas();
                    setSelection({ kind: 'line', id: line.id });
                  }}
                  className="cursor-pointer"
                >
                  {selected ? (
                    <line {...points} strokeWidth={7} className="stroke-pb-green-200" />
                  ) : null}
                  <line
                    {...points}
                    strokeWidth={STROKE_WIDTH}
                    strokeDasharray={line.dashed ? '6 4' : undefined}
                    markerEnd={line.arrow ? `url(#${markerId})` : undefined}
                    className="stroke-pb-ink"
                  />
                  {/* Wide invisible stroke so a thin line is easy to click. */}
                  <line {...points} strokeWidth={12} stroke="transparent" />
                </g>
              );
            })}

            {/* Resize handle sits above every shape and line so it is always reachable. */}
            {selectedShape ? (
              <rect
                x={selectedShape.x + selectedShape.w - 5}
                y={selectedShape.y + selectedShape.h - 5}
                width={10}
                height={10}
                strokeWidth={1.5}
                className="cursor-nwse-resize fill-pb-surface stroke-pb-ink"
                onPointerDown={(event) => handleResizePointerDown(event, selectedShape)}
              />
            ) : null}
          </svg>
        </div>

        {/* Format panel */}
        <div className="flex min-h-0 flex-col gap-4 overflow-auto border-l border-pb-border p-4">
          <p className="text-[12px] font-bold text-pb-ink">Format</p>
          {selectedShape ? (
            <ShapeFormat
              shape={selectedShape}
              onPatch={(patch) => patchShape(selectedShape.id, patch)}
              onDuplicate={duplicateSelectedShape}
              onReorder={reorderSelectedShape}
              onDelete={deleteSelection}
            />
          ) : selectedLine ? (
            <LineFormat
              line={selectedLine}
              onPatch={(patch) => patchLine(selectedLine.id, patch)}
              onDelete={deleteSelection}
            />
          ) : (
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-2">
                <p className="text-[11px] font-bold text-pb-ink">Diagram</p>
                <label className="flex items-center gap-2 text-[12px] text-pb-ink">
                  <input
                    type="checkbox"
                    checked={showGrid}
                    onChange={(event) => setShowGrid(event.target.checked)}
                    className="size-4 accent-pb-ink"
                  />
                  Grid
                </label>
              </div>
              <p className="text-[11px] leading-snug text-pb-muted">
                Select a shape or line to edit it. Press Delete to remove the selection.
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

// --- Pieces ------------------------------------------------------------------------------------

/** A palette button with a live mini-preview of its shape; clicking adds that shape. */
function PaletteTile({ kind, onAdd }: { kind: ShapeKind; onAdd: () => void }): React.JSX.Element {
  const spec = SHAPE_SPECS[kind];
  const pad = 2;
  const fit = Math.min(PREVIEW_SIZE / (spec.w + pad * 2), PREVIEW_SIZE / (spec.h + pad * 2));
  // Counter the preview's downscale so outlines keep the canvas's 1.5px weight.
  const strokeWidth = Math.min(STROKE_WIDTH / fit, 8);
  const isText = kind === 'text';
  return (
    <button
      type="button"
      onClick={onAdd}
      title={spec.label}
      aria-label={`Add ${spec.label}`}
      className="flex size-11 items-center justify-center rounded-[10px] border border-pb-border bg-pb-surface transition-colors duration-200 hover:border-pb-ink hover:bg-pb-surface-2"
    >
      {isText ? (
        <span aria-hidden="true" className="text-[9px] font-bold text-pb-ink">
          Aa
        </span>
      ) : (
        <svg
          width={PREVIEW_SIZE}
          height={PREVIEW_SIZE}
          viewBox={`${-pad} ${-pad} ${spec.w + pad * 2} ${spec.h + pad * 2}`}
          aria-hidden="true"
        >
          {drawShape(kind, spec.w, spec.h, fillClassOf(spec.fill), strokeWidth)}
        </svg>
      )}
    </button>
  );
}

/** A shape's text, drawn inside its text region(s) with wrapping. */
function ShapeText({ shape }: { shape: DiagramShape }): React.JSX.Element {
  const { first, rest } = splitText(shape.text);
  return (
    <>
      {textRegions(shape.kind, shape.w, shape.h).map((region, index) => {
        const content = region.part === 'all' ? shape.text : region.part === 'first' ? first : rest;
        if (!content || region.w <= 0 || region.h <= 0) return null;
        return (
          <foreignObject
            key={index}
            x={region.x}
            y={region.y}
            width={region.w}
            height={region.h}
            pointerEvents="none"
          >
            <div
              className="flex size-full overflow-hidden px-1.5 py-0.5 text-[12px] leading-[1.3] break-words whitespace-pre-wrap text-pb-ink"
              style={{
                alignItems: region.valign === 'center' ? 'center' : 'flex-start',
                justifyContent: region.align === 'center' ? 'center' : 'flex-start',
                textAlign: region.align,
                fontWeight: region.bold ? 700 : 500,
              }}
            >
              {content}
            </div>
          </foreignObject>
        );
      })}
    </>
  );
}

const FORMAT_BUTTON =
  'h-8 rounded-full border border-pb-border bg-pb-surface px-2 text-[11px] font-semibold whitespace-nowrap text-pb-ink transition-colors duration-200 hover:border-pb-ink hover:bg-pb-surface-2';

function FormatSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-[11px] font-bold text-pb-ink">{title}</p>
      {children}
    </div>
  );
}

function ShapeFormat({
  shape,
  onPatch,
  onDuplicate,
  onReorder,
  onDelete,
}: {
  shape: DiagramShape;
  onPatch: (patch: Partial<DiagramShape>) => void;
  onDuplicate: () => void;
  onReorder: (position: 'front' | 'back') => void;
  onDelete: () => void;
}): React.JSX.Element {
  const hasText = textRegions(shape.kind, shape.w, shape.h).length > 0;
  const numberField = (label: string, value: number, key: 'w' | 'h'): React.JSX.Element => (
    <label className="flex flex-1 flex-col gap-1 text-[11px] text-pb-muted">
      {label}
      <input
        type="number"
        min={MIN_SHAPE_SIZE}
        max={MAX_SHAPE_SIZE}
        value={value}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (Number.isFinite(next)) {
            onPatch({ [key]: clamp(Math.round(next), MIN_SHAPE_SIZE, MAX_SHAPE_SIZE) });
          }
        }}
        className="h-8 w-full rounded-lg border border-pb-border bg-pb-surface px-2 text-[12px] text-pb-ink focus:border-pb-ink"
      />
    </label>
  );

  return (
    <div className="flex flex-col gap-4">
      <FormatSection title={SHAPE_SPECS[shape.kind].label}>
        {hasText ? (
          <label className="flex flex-col gap-1 text-[11px] text-pb-muted">
            Text
            <textarea
              value={shape.text}
              onChange={(event) => onPatch({ text: event.target.value })}
              rows={3}
              className="w-full resize-none rounded-lg border border-pb-border bg-pb-surface px-2 py-1.5 text-[12px] leading-snug text-pb-ink focus:border-pb-ink"
            />
          </label>
        ) : null}
      </FormatSection>

      <FormatSection title="Fill">
        <div role="group" aria-label="Fill" className="flex gap-1.5">
          {FILL_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-label={option.label}
              aria-pressed={shape.fill === option.id}
              title={option.label}
              onClick={() => onPatch({ fill: option.id })}
              className={`size-6 rounded-full border-2 transition-colors duration-200 ${option.swatchClass} ${
                shape.fill === option.id ? 'border-pb-ink' : 'border-pb-border hover:border-pb-ink'
              }`}
            />
          ))}
        </div>
      </FormatSection>

      <FormatSection title="Size">
        <div className="flex gap-2">
          {numberField('W', shape.w, 'w')}
          {numberField('H', shape.h, 'h')}
        </div>
      </FormatSection>

      <FormatSection title="Arrange">
        <div className="grid grid-cols-2 gap-1.5">
          <button type="button" onClick={onDuplicate} className={FORMAT_BUTTON}>
            Duplicate
          </button>
          <button type="button" onClick={() => onReorder('front')} className={FORMAT_BUTTON}>
            To front
          </button>
          <button type="button" onClick={() => onReorder('back')} className={FORMAT_BUTTON}>
            To back
          </button>
          <button
            type="button"
            onClick={onDelete}
            className={`${FORMAT_BUTTON} border-pb-red-600 text-pb-red-600 hover:border-pb-red-600 hover:bg-pb-red-50`}
          >
            Delete
          </button>
        </div>
      </FormatSection>
    </div>
  );
}

function LineFormat({
  line,
  onPatch,
  onDelete,
}: {
  line: DiagramLine;
  onPatch: (patch: Partial<DiagramLine>) => void;
  onDelete: () => void;
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <FormatSection title="Line">
        <label className="flex items-center gap-2 text-[12px] text-pb-ink">
          <input
            type="checkbox"
            checked={line.dashed}
            onChange={(event) => onPatch({ dashed: event.target.checked })}
            className="size-4 accent-pb-ink"
          />
          Dashed
        </label>
        <label className="flex items-center gap-2 text-[12px] text-pb-ink">
          <input
            type="checkbox"
            checked={line.arrow}
            onChange={(event) => onPatch({ arrow: event.target.checked })}
            className="size-4 accent-pb-ink"
          />
          Arrow
        </label>
      </FormatSection>
      <button
        type="button"
        onClick={onDelete}
        className={`${FORMAT_BUTTON} border-pb-red-600 text-pb-red-600 hover:border-pb-red-600 hover:bg-pb-red-50`}
      >
        Delete
      </button>
    </div>
  );
}
