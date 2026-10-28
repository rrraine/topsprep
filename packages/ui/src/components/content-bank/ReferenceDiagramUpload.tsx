'use client';

import type { ReferenceDiagram } from '@topsprep/types';
import { MAX_REFERENCE_DIAGRAM_CHARS, REFERENCE_DIAGRAM_EXTENSIONS } from '@topsprep/types';
import { useRef, useState } from 'react';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { UploadIcon } from '../icons/UploadIcon';
import { XCircleIcon } from '../icons/XCircleIcon';

const ACCEPT = Object.keys(REFERENCE_DIAGRAM_EXTENSIONS).join(',');

function extensionOf(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot === -1 ? '' : fileName.slice(dot).toLowerCase();
}

/**
 * @description Reads and validates an uploaded UML/Diagram reference diagram. Only draw.io XML
 * (`.xml`, `.drawio`) and Mermaid (`.mmd`, `.mermaid`) are accepted, decided by the file
 * extension — PDF, DOCX, images and anything else are rejected, since the AI grader needs diagram
 * text it can read. Throws an `Error` with a message suitable for direct display on any failure.
 */
export async function parseReferenceDiagramFile(file: File): Promise<ReferenceDiagram> {
  const format = REFERENCE_DIAGRAM_EXTENSIONS[extensionOf(file.name)];
  if (!format) {
    throw new Error('Unsupported format — upload a draw.io .xml or a Mermaid .mmd file.');
  }
  const content = (await file.text()).trim();
  if (!content) throw new Error('That file is empty.');
  if (content.length > MAX_REFERENCE_DIAGRAM_CHARS) {
    throw new Error('That diagram is too large — keep it under 90,000 characters.');
  }
  if (format === 'drawio' && !/<mxfile|<mxGraphModel/.test(content)) {
    throw new Error('That XML file isn’t a draw.io diagram.');
  }
  return { format, fileName: file.name, content };
}

export interface ReferenceDiagramUploadProps {
  value: ReferenceDiagram | null;
  onChange: (value: ReferenceDiagram | null) => void;
}

/**
 * @description File upload for a UML/Diagram item's reference diagram — surfaces the rejection
 * reason inline (wrong format, empty, too large, non-draw.io XML) rather than silently accepting
 * a file the grader can't read.
 */
export function ReferenceDiagramUpload({
  value,
  onChange,
}: ReferenceDiagramUploadProps): React.JSX.Element {
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File): Promise<void> {
    try {
      const parsed = await parseReferenceDiagramFile(file);
      setError(null);
      onChange(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read that file.');
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold text-pb-ink">
        Reference Diagram (draw.io .xml or Mermaid .mmd)
      </span>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="pb-hit flex h-9 items-center gap-1.5 rounded-full border-[1.5px] border-pb-ink bg-pb-surface px-4 text-xs font-semibold text-pb-ink transition-[background-color] duration-200 hover:bg-pb-surface-3"
        >
          <UploadIcon className="size-3.5" />
          Upload Diagram
        </button>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void handleFile(file);
            event.target.value = '';
          }}
        />
        {value && !error ? (
          <span className="flex items-center gap-1.5 text-xs font-medium text-pb-green-700">
            <CheckCircleIcon className="size-3.5" />
            {value.fileName} ({value.format === 'drawio' ? 'draw.io' : 'Mermaid'})
            <button
              type="button"
              onClick={() => onChange(null)}
              className="ml-1 font-semibold text-pb-muted hover:text-pb-red-600"
            >
              Remove
            </button>
          </span>
        ) : null}
      </div>
      {error ? (
        <span className="flex items-start gap-1.5 text-xs text-pb-red-600">
          <XCircleIcon className="mt-0.5 size-3.5 shrink-0" />
          {error}
        </span>
      ) : null}
    </div>
  );
}
