import type { KnowledgeMapArea, KnowledgeMapSection } from '@topsprep/types';
import { useEffect } from 'react';
import { ChevronDownIcon } from '../icons/ChevronDownIcon';
import { PlayIcon } from '../icons/PlayIcon';
import { XIcon } from '../icons/XIcon';
import { PbButton } from '../pebble/PbButton';
import { PbMasteryBar } from '../pebble/PbMastery';
import {
  masteryBandFor,
  MASTERY_BAND_ORDER,
  MASTERY_BAND_RANGE_LABEL,
  MASTERY_BAND_STYLE,
} from './mastery-style';

/** "Weak", "Strong", … as a small colored pill, banded from a raw mastery percent (Std §2.3) —
 *  never a separately-stored status, so the pill can't disagree with the number next to it. */
export function MasteryStatusPill({ percent }: { percent: number | null }): React.JSX.Element {
  const style = MASTERY_BAND_STYLE[masteryBandFor(percent)];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold"
      style={{ backgroundColor: style.softBg, color: style.text }}
    >
      <span className="size-1.5 rounded-full" style={{ backgroundColor: style.color }} />
      {style.label}
    </span>
  );
}

/**
 * A mastery bar that grows from 0 on first paint, with a tick at the student's own target — the
 * only reference line progress is ever drawn against (design rule #1). Thin wrapper around the
 * shared `PbMasteryBar` (packages/ui/src/components/pebble/PbMastery.tsx) that just sets the
 * Knowledge Map's taller height and un-capped width; coloring is `PbMasteryBar`'s own
 * percent-threshold default (Std §2.3), the same bands `MasteryStatusPill` labels.
 */
export function MasteryBar({
  percent,
  targetPercent,
  delayMs = 0,
}: {
  percent: number | null;
  targetPercent: number;
  delayMs?: number;
}): React.JSX.Element {
  return (
    <PbMasteryBar
      pct={percent}
      targetPct={targetPercent}
      delayMs={delayMs}
      heightClassName="h-1.5"
      maxWidthPx={null}
    />
  );
}

export function KnowledgeMapLegend({
  targetPercent,
}: {
  targetPercent: number;
}): React.JSX.Element {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {MASTERY_BAND_ORDER.map((band) => {
        const style = MASTERY_BAND_STYLE[band];
        return (
          <span
            key={band}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs"
            style={{ backgroundColor: style.softBg, color: style.text }}
          >
            <span className="size-2 rounded-full" style={{ backgroundColor: style.color }} />
            <span className="font-semibold">{style.label}</span>
            {band === 'not-started' ? null : (
              <span className="opacity-80">{MASTERY_BAND_RANGE_LABEL[band]}</span>
            )}
          </span>
        );
      })}
      <span className="inline-flex items-center gap-1.5 rounded-full bg-pb-surface-3 px-3 py-1 text-xs font-semibold text-pb-ink">
        <span className="h-2.5 w-px bg-pb-ink/40" />
        Your goal: {targetPercent}%
      </span>
    </div>
  );
}

export interface KnowledgeMapSectionPanelProps {
  readonly section: KnowledgeMapSection | null;
  readonly area: KnowledgeMapArea | null;
  readonly targetPercent: number;
  readonly onClose: () => void;
  readonly onPracticeSection: (sectionId: string) => void;
}

/**
 * @description A selected section's own card, rendered inline at the bottom of the Knowledge Map
 * (not a sidebar or a modal sheet) — its code/name, question/topic stats and mastery bar, and one
 * "Practice" shortcut for the whole section, mirroring the Library's Section row (code + name +
 * stats + an ink "Practice" button with a Play icon) rather than listing every topic separately.
 * Renders nothing once no section is selected.
 */
export function KnowledgeMapSectionPanel({
  section,
  area,
  targetPercent,
  onClose,
  onPracticeSection,
}: KnowledgeMapSectionPanelProps): React.JSX.Element | null {
  useEffect(() => {
    if (!section) return;
    const handleKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [section, onClose]);

  if (!section) return null;

  const questionCount = section.topics.reduce((sum, topic) => sum + topic.itemCount, 0);
  const canPractice = questionCount > 0;

  return (
    <div
      key={section.id}
      className="rounded-2xl border border-pb-border bg-pb-surface p-4 sm:p-5 motion-safe:animate-[progress-panel-in_260ms_ease-out_both]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-wide text-pb-faint uppercase">
            {area ? `${area.code} · ${area.name}` : 'Section'}
          </p>
          <h2 className="mt-1 text-lg leading-snug font-bold text-pb-ink">
            <span className="mr-1.5 text-pb-faint">{section.code}</span>
            {section.name}
            {section.hasNext ? (
              <span className="ml-2 inline-flex items-center rounded-full bg-pb-ink px-2 py-0.5 text-[10px] font-semibold text-pb-surface align-middle">
                Next
              </span>
            ) : null}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close section details"
          className="flex size-8 shrink-0 items-center justify-center rounded-full text-pb-muted transition-colors hover:bg-pb-surface-3"
        >
          <XIcon className="size-4" />
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-pb-muted">
            {questionCount} question{questionCount === 1 ? '' : 's'} · {section.topicCount} topic
            {section.topicCount === 1 ? '' : 's'}
          </p>
          <div className="mt-2 flex items-center gap-2">
            <MasteryBar percent={section.masteryPercent} targetPercent={targetPercent} />
            <span className="min-w-10 text-sm font-bold text-pb-ink tabular-nums">
              {section.masteryPercent === null ? '—' : `${section.masteryPercent}%`}
            </span>
          </div>
        </div>
        <PbButton
          variant="primary"
          size="sm"
          onClick={() => onPracticeSection(section.id)}
          disabled={!canPractice}
          iconLeft={<PlayIcon className="size-3.5" />}
          title={canPractice ? undefined : 'No items yet'}
        >
          Practice
        </PbButton>
      </div>
    </div>
  );
}

export interface KnowledgeMapSubjectListProps {
  readonly areas: KnowledgeMapArea[];
  readonly targetPercent: number;
  readonly selectedSectionId: string | null;
  readonly onSelectSection: (sectionId: string) => void;
}

/**
 * @description The same map as a list — every subject with its sections — for small screens,
 * keyboard users, and anyone who'd rather scan than explore. Subjects collapse/expand natively
 * (`<details>`), so it works without JavaScript state.
 */
export function KnowledgeMapSubjectList({
  areas,
  targetPercent,
  selectedSectionId,
  onSelectSection,
}: KnowledgeMapSubjectListProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-3">
      {areas.map((area) => (
        <details
          key={area.code}
          open={area.hasNext || undefined}
          className="group rounded-2xl border border-pb-border bg-pb-surface"
        >
          <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 [&::-webkit-details-marker]:hidden">
            <span className="text-sm font-bold text-pb-ink">{area.code}</span>
            <span className="min-w-0 flex-1 truncate text-sm text-pb-ink">{area.name}</span>
            <span className="text-sm font-bold text-pb-ink tabular-nums">
              {area.masteryPercent === null ? '—' : `${area.masteryPercent}%`}
            </span>
            <ChevronDownIcon className="size-4 shrink-0 text-pb-faint transition-transform duration-200 group-open:rotate-180" />
          </summary>
          <ul className="flex flex-col gap-1 border-t border-pb-border p-2">
            {area.sections.map((section) => {
              const selected = section.id === selectedSectionId;
              return (
                <li key={section.id}>
                  <button
                    type="button"
                    onClick={() => onSelectSection(section.id)}
                    aria-pressed={selected}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                      selected ? 'bg-pb-green-50' : 'hover:bg-pb-surface-2'
                    }`}
                  >
                    <span className="w-10 shrink-0 text-xs font-bold text-pb-muted">
                      {section.code}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <span className="truncate text-sm text-pb-ink">
                        {section.name}
                        {section.hasNext ? (
                          <span className="ml-2 inline-flex items-center rounded-full bg-pb-ink px-1.5 py-0.5 text-[9px] font-semibold text-pb-surface align-middle">
                            Next
                          </span>
                        ) : null}
                      </span>
                      <MasteryBar percent={section.masteryPercent} targetPercent={targetPercent} />
                    </span>
                    <span className="w-10 shrink-0 text-right text-xs font-semibold text-pb-ink tabular-nums">
                      {section.masteryPercent === null ? '—' : `${section.masteryPercent}%`}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </details>
      ))}
    </div>
  );
}
