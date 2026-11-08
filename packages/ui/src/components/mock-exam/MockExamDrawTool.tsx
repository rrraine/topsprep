'use client';

import { useEffect, useRef, useState } from 'react';
import { XIcon } from '../icons/XIcon';

interface Stroke {
  readonly color: string;
  readonly width: number;
  readonly points: ReadonlyArray<readonly [number, number]>;
}

const COLORS = ['#353535', '#d93025', '#1a73e8', '#188038'] as const;

export interface MockExamDrawToolProps {
  /** Whether the drawing layer is showing and accepting input. */
  readonly active: boolean;
  readonly onClose: () => void;
}

/**
 * @description A freehand drawing layer laid over the question area (between the header and footer).
 * Stays mounted while hidden so the student's strokes survive closing and reopening it. Not used
 * in the Mock Exam.
 * @param props - Whether it is active and the close handler.
 */
export function MockExamDrawTool({ active, onClose }: MockExamDrawToolProps): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const current = useRef<Stroke | null>(null);
  const [color, setColor] = useState<string>(COLORS[0]);
  const [erasing, setErasing] = useState(false);

  function redraw(): void {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const stroke of [...strokes.current, ...(current.current ? [current.current] : [])]) {
      const [first, ...rest] = stroke.points;
      if (!first) continue;
      ctx.globalCompositeOperation = stroke.color === 'erase' ? 'destination-out' : 'source-over';
      ctx.strokeStyle = stroke.color === 'erase' ? '#000' : stroke.color;
      ctx.lineWidth = stroke.width;
      ctx.beginPath();
      ctx.moveTo(first[0], first[1]);
      if (rest.length === 0) ctx.lineTo(first[0] + 0.01, first[1]);
      for (const [x, y] of rest) ctx.lineTo(x, y);
      ctx.stroke();
    }
  }

  useEffect(() => {
    function resize(): void {
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = canvas.clientWidth;
      canvas.height = canvas.clientHeight;
      redraw();
    }
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [active]);

  function pointOf(event: React.PointerEvent<HTMLCanvasElement>): [number, number] {
    const rect = event.currentTarget.getBoundingClientRect();
    return [event.clientX - rect.left, event.clientY - rect.top];
  }

  function onDown(event: React.PointerEvent<HTMLCanvasElement>): void {
    event.currentTarget.setPointerCapture(event.pointerId);
    current.current = {
      color: erasing ? 'erase' : color,
      width: erasing ? 18 : 3,
      points: [pointOf(event)],
    };
    redraw();
  }

  function onMove(event: React.PointerEvent<HTMLCanvasElement>): void {
    if (!current.current) return;
    current.current = {
      ...current.current,
      points: [...current.current.points, pointOf(event)],
    };
    redraw();
  }

  function onUp(): void {
    if (current.current) strokes.current.push(current.current);
    current.current = null;
  }

  function clearAll(): void {
    strokes.current = [];
    current.current = null;
    redraw();
  }

  return (
    <div
      className={active ? 'fixed inset-x-0 top-16 bottom-16 z-30' : 'hidden'}
      aria-hidden={!active}
    >
      <canvas
        ref={canvasRef}
        aria-label="Drawing layer"
        className="size-full cursor-crosshair touch-none"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      />
      <div className="absolute top-3 right-4 flex items-center gap-2 rounded-full border border-pb-border bg-pb-surface px-3 py-1.5 shadow-md">
        {COLORS.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`Pen ${c}`}
            aria-pressed={!erasing && color === c}
            onClick={() => {
              setColor(c);
              setErasing(false);
            }}
            className={`size-5 rounded-full border-2 ${!erasing && color === c ? 'border-pb-ink' : 'border-transparent'}`}
            style={{ backgroundColor: c }}
          />
        ))}
        <button
          type="button"
          aria-pressed={erasing}
          onClick={() => setErasing((value) => !value)}
          className={`rounded-full border px-3 py-1 text-[12px] font-semibold ${erasing ? 'border-pb-ink bg-pb-green-50' : 'border-pb-border'}`}
        >
          Eraser
        </button>
        <button
          type="button"
          onClick={clearAll}
          className="rounded-full border border-pb-border px-3 py-1 text-[12px] font-semibold"
        >
          Clear
        </button>
        <button type="button" onClick={onClose} aria-label="Close drawing" className="p-1">
          <XIcon className="size-4" />
        </button>
      </div>
    </div>
  );
}
