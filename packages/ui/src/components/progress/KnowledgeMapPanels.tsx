'use client';

import type {
  KnowledgeMapArea,
  KnowledgeMapSection,
  KnowledgeMapTopic,
  MasteryStatus,
} from '@topsprep/types';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDownIcon } from '../icons/ChevronDownIcon';
import { XIcon } from '../icons/XIcon';
import { MASTERY_STATUS_ORDER, MASTERY_STATUS_STYLE, useAfterFirstPaint } from './mastery-style';

/** "Priority", "Strong", … as a small colored pill. */
export function MasteryStatusPill({ status }: { status: MasteryStatus }): React.JSX.Element {
  const style = MASTERY_STATUS_STYLE[status];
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
 * only reference line progress is ever drawn against (design rule #1).
 */
export function MasteryBar({
  percent,
  status,
  targetPercent,
  delayMs = 0,
}: {
  percent: number | null;
  status: MasteryStatus;
  targetPercent: number;
  delayMs?: number;
}): React.JSX.Element {
  const ready = useAfterFirstPaint();
  return (
    <div className="relative h-1.5 w-full rounded-full bg-[#f1eee9]">
      <div
        className="h-full rounded-full motion-safe:transition-[width] motion-safe:duration-700"
        style={{
          width: `${ready ? (percent ?? 0) : 0}%`,
          backgroundColor: MASTERY_STATUS_STYLE[status].color,
          transitionTimingFunction: 'cubic-bezier(0.22,1,0.36,1)',
          transitionDelay: `${delayMs}ms`,
        }}
      />
      <span
        aria-hidden="true"
        className="absolute -top-0.5 h-2.5 w-px bg-[#101828]/40"
        style={{ left: `${targetPercent}%` }}
      />
    </div>
  );
}

export function KnowledgeMapLegend({
  targetPercent,
}: {
  targetPercent: number;
}): React.JSX.Element {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#6a7282]">
      {MASTERY_STATUS_ORDER.map((status) => (
        <span key={status} className="inline-flex items-center gap-1.5">
          <span
            className="size-2.5 rounded-full"
            style={{ backgroundColor: MASTERY_STATUS_STYLE[status].color }}
          />
          {MASTERY_STATUS_STYLE[status].label}
        </span>
      ))}
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2.5 w-px bg-[#101828]/40" />
        Your goal: {targetPercent}%
      </span>
    </div>
  );
}

function TopicRow({
  topic,
  targetPercent,
  index,
  onPracticeTopic,
}: {
  topic: KnowledgeMapTopic;
  targetPercent: number;
  index: number;
  onPracticeTopic: (topicId: string) => void;
}): React.JSX.Element {
  const canPractice = topic.itemCount > 0;
  return (
    <li
      className="flex flex-col gap-2 rounded-xl border border-[#f3f4f6] bg-white px-3 py-3 motion-safe:animate-[progress-fade-up_320ms_ease-out_both]"
      style={{ animationDelay: `${Math.min(index, 12) * 35}ms` }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm leading-snug font-semibold text-[#101828]">{topic.name}</p>
          <p className="mt-0.5 text-[11px] text-[#99a1af]">
            {topic.observationCount > 0
              ? `${topic.observationCount} answer${topic.observationCount === 1 ? '' : 's'}`
              : 'Not practiced yet'}
          </p>
        </div>
        <span className="shrink-0 text-sm font-bold text-[#101828] tabular-nums">
          {topic.masteryPercent === null ? '—' : `${topic.masteryPercent}%`}
        </span>
      </div>
      <MasteryBar
        percent={topic.masteryPercent}
        status={topic.status}
        targetPercent={targetPercent}
        delayMs={120 + Math.min(index, 12) * 35}
      />
      <div className="flex items-center justify-between gap-2">
        <MasteryStatusPill status={topic.status} />
        <button
          type="button"
          disabled={!canPractice}
          onClick={() => onPracticeTopic(topic.id)}
          className="rounded-full bg-gold px-3 py-1.5 text-xs font-semibold text-[#101828] transition-colors hover:bg-gold/90 disabled:cursor-not-allowed disabled:bg-[#f3f4f6] disabled:text-[#99a1af]"
        >
          {canPractice ? 'Practice' : 'No items yet'}
        </button>
      </div>
    </li>
  );
}

function SectionDetail({
  section,
  area,
  targetPercent,
  onClose,
  onPracticeTopic,
}: {
  section: KnowledgeMapSection;
  area: KnowledgeMapArea | null;
  targetPercent: number;
  onClose: () => void;
  onPracticeTopic: (topicId: string) => void;
}): React.JSX.Element {
  const subsections = new Map<string, KnowledgeMapTopic[]>();
  for (const topic of section.topics) {
    const group = subsections.get(topic.subsectionName) ?? [];
    group.push(topic);
    subsections.set(topic.subsectionName, group);
  }
  let rowIndex = 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-wide text-[#99a1af] uppercase">
            {area ? `${area.code} · ${area.name}` : 'Section'}
          </p>
          <h2 className="mt-1 font-heading text-lg leading-snug font-bold text-[#101828]">
            {section.name}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close section details"
          className="flex size-8 shrink-0 items-center justify-center rounded-full text-[#6a7282] transition-colors hover:bg-[#f3f4f6]"
        >
          <XIcon className="size-4" />
        </button>
      </div>

      <div className="flex items-end justify-between gap-4 rounded-2xl bg-[#f8f8f7] p-4">
        <div>
          <p className="font-heading text-3xl font-bold text-[#101828] tabular-nums">
            {section.masteryPercent === null ? '—' : `${section.masteryPercent}%`}
          </p>
          <p className="text-xs text-[#6a7282]">
            {section.practicedTopicCount} of {section.topicCount} topics practiced
          </p>
        </div>
        <MasteryStatusPill status={section.status} />
      </div>

      {[...subsections.entries()].map(([subsectionName, topics]) => (
        <div key={subsectionName} className="flex flex-col gap-2">
          <p className="text-xs font-bold text-[#364153]">{subsectionName}</p>
          <ul className="flex flex-col gap-2">
            {topics.map((topic) => (
              <TopicRow
                key={topic.id}
                topic={topic}
                targetPercent={targetPercent}
                index={rowIndex++}
                onPracticeTopic={onPracticeTopic}
              />
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export interface KnowledgeMapSectionPanelProps {
  readonly section: KnowledgeMapSection | null;
  readonly area: KnowledgeMapArea | null;
  readonly targetPercent: number;
  readonly onClose: () => void;
  readonly onPracticeTopic: (topicId: string) => void;
}

/**
 * @description A selected section's topics, grouped by subsection, each with its mastery bar
 * (ticked at the student's goal) and a "Practice" shortcut into a Study Area session. A sticky
 * side panel from `lg` up; below that, a bottom sheet that slides up over a dimmed backdrop and
 * closes on backdrop tap or Escape.
 */
export function KnowledgeMapSectionPanel({
  section,
  area,
  targetPercent,
  onClose,
  onPracticeTopic,
}: KnowledgeMapSectionPanelProps): React.JSX.Element {
  // `document` only exists after mount (this renders on the server first).
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setPortalTarget(document.body));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!section) return;
    const handleKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [section, onClose]);

  return (
    <>
      {/* lg+: side panel */}
      <aside className="hidden lg:block">
        <div className="sticky top-6 max-h-[calc(100vh-3rem)] overflow-y-auto rounded-2xl border border-[#e8e4df] bg-white p-5">
          {section ? (
            <div
              key={section.id}
              className="motion-safe:animate-[progress-panel-in_260ms_ease-out_both]"
            >
              <SectionDetail
                section={section}
                area={area}
                targetPercent={targetPercent}
                onClose={onClose}
                onPracticeTopic={onPracticeTopic}
              />
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
              <p className="text-sm font-semibold text-[#101828]">Pick a section</p>
              <p className="text-xs leading-relaxed text-[#99a1af]">
                Select any node on the outer ring to see its topics and jump straight into practice.
              </p>
            </div>
          )}
        </div>
      </aside>

      {/* below lg: bottom sheet — portaled to <body>, so an animated (transformed) ancestor can't
          turn `position: fixed` into "fixed to that ancestor". */}
      {section && portalTarget
        ? createPortal(
            <div
              className="fixed inset-0 z-40 lg:hidden"
              role="dialog"
              aria-modal="true"
              aria-label={section.name}
            >
              <button
                type="button"
                aria-label="Close section details"
                onClick={onClose}
                className="absolute inset-0 bg-[#101828]/30 motion-safe:animate-[modal-backdrop-in_200ms_ease-out_both]"
              />
              <div
                key={section.id}
                className="absolute inset-x-0 bottom-0 max-h-[82vh] overflow-y-auto overscroll-contain rounded-t-3xl bg-cream px-4 pt-3 pb-8 shadow-2xl motion-safe:animate-[progress-sheet-up_320ms_cubic-bezier(0.22,1,0.36,1)_both]"
              >
                <div
                  className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#d1d5dc]"
                  aria-hidden="true"
                />
                <SectionDetail
                  section={section}
                  area={area}
                  targetPercent={targetPercent}
                  onClose={onClose}
                  onPracticeTopic={onPracticeTopic}
                />
              </div>
            </div>,
            portalTarget,
          )
        : null}
    </>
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
          open={area.status === 'priority' || undefined}
          className="group rounded-2xl border border-[#e8e4df] bg-white"
        >
          <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 [&::-webkit-details-marker]:hidden">
            <span className="font-heading text-sm font-bold text-[#101828]">{area.code}</span>
            <span className="min-w-0 flex-1 truncate text-sm text-[#364153]">{area.name}</span>
            <span className="text-sm font-bold text-[#101828] tabular-nums">
              {area.masteryPercent === null ? '—' : `${area.masteryPercent}%`}
            </span>
            <ChevronDownIcon className="size-4 shrink-0 text-[#99a1af] transition-transform duration-200 group-open:rotate-180" />
          </summary>
          <ul className="flex flex-col gap-1 border-t border-[#f3f4f6] p-2">
            {area.sections.map((section) => {
              const selected = section.id === selectedSectionId;
              return (
                <li key={section.id}>
                  <button
                    type="button"
                    onClick={() => onSelectSection(section.id)}
                    aria-pressed={selected}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                      selected ? 'bg-gold/15' : 'hover:bg-[#f8f8f7]'
                    }`}
                  >
                    <span className="w-8 shrink-0 text-xs font-bold text-[#6a7282]">
                      {section.code}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <span className="truncate text-sm text-[#101828]">{section.name}</span>
                      <MasteryBar
                        percent={section.masteryPercent}
                        status={section.status}
                        targetPercent={targetPercent}
                      />
                    </span>
                    <span className="w-10 shrink-0 text-right text-xs font-semibold text-[#364153] tabular-nums">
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
