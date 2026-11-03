import type {
  KnowledgeMapArea,
  KnowledgeMapOverview,
  KnowledgeMapSection,
  TopcitModuleCode,
} from '@topsprep/types';
import { useMemo, useState } from 'react';
import { MASTERY_STATUS_STYLE, useAfterFirstPaint } from './mastery-style';

// Layout in SVG user units — the viewBox scales the whole map to its container, so it's
// resolution-independent from a phone to a wide monitor.
const VIEW = 800;
const CENTER = VIEW / 2;
const R_AREA = 185;
const R_SECTION = 322;
const AREA_RADIUS = 56;
const SECTION_RADIUS = 25;
const CENTER_RADIUS = 74;
/** Empty arc between subjects, so each subject's sections read as one cluster. */
const SUBJECT_GAP_DEG = 14;

const NODE_EASE = 'cubic-bezier(0.22,1,0.36,1)';

interface PlacedArea {
  area: KnowledgeMapArea;
  x: number;
  y: number;
  index: number;
}

interface PlacedSection {
  section: KnowledgeMapSection;
  areaCode: TopcitModuleCode;
  x: number;
  y: number;
  /** Bezier control point for the subject → section edge. */
  cx: number;
  cy: number;
  index: number;
  /** 1-based position within its own subject — `Section.code` was removed from the schema, so
   *  this is the node's display label now, not a stable syllabus reference. */
  positionInArea: number;
}

function polar(radius: number, degrees: number): [number, number] {
  const radians = (degrees * Math.PI) / 180;
  return [CENTER + radius * Math.cos(radians), CENTER + radius * Math.sin(radians)];
}

/**
 * Spreads the sections evenly around the circle, each subject owning a contiguous arc sized by
 * its section count (with a small gap between subjects); each subject sits at the middle of its
 * arc on the inner ring. Starts at 12 o'clock and runs clockwise in syllabus order.
 */
function layout(areas: KnowledgeMapArea[]): { areas: PlacedArea[]; sections: PlacedSection[] } {
  const sectionTotal = areas.reduce((sum, area) => sum + area.sections.length, 0);
  const step = sectionTotal > 0 ? (360 - SUBJECT_GAP_DEG * areas.length) / sectionTotal : 0;
  let angle = -90 + SUBJECT_GAP_DEG / 2;
  const placedAreas: PlacedArea[] = [];
  const placedSections: PlacedSection[] = [];

  areas.forEach((area, areaIndex) => {
    const start = angle;
    area.sections.forEach((section, sectionIndexInArea) => {
      const theta = angle + step / 2;
      const [x, y] = polar(R_SECTION, theta);
      const areaTheta = start + (area.sections.length * step) / 2;
      const [cx, cy] = polar((R_AREA + R_SECTION) / 2, (theta + areaTheta) / 2);
      placedSections.push({
        section,
        areaCode: area.code,
        x,
        y,
        cx,
        cy,
        index: placedSections.length,
        positionInArea: sectionIndexInArea + 1,
      });
      angle += step;
    });
    const [x, y] = polar(R_AREA, (start + angle) / 2);
    placedAreas.push({ area, x, y, index: areaIndex });
    angle += SUBJECT_GAP_DEG;
  });
  return { areas: placedAreas, sections: placedSections };
}

/** A progress ring: grey track plus a status-colored arc that grows from 0 on first paint. */
function MasteryRing({
  x,
  y,
  r,
  percent,
  color,
  width,
  ready,
  delayMs,
}: {
  x: number;
  y: number;
  r: number;
  percent: number | null;
  color: string;
  width: number;
  ready: boolean;
  delayMs: number;
}): React.JSX.Element {
  return (
    <>
      <circle cx={x} cy={y} r={r} fill="none" stroke="var(--pb-surface-3)" strokeWidth={width} />
      {percent !== null ? (
        <circle
          cx={x}
          cy={y}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={width}
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${ready ? Math.max(percent, 1) : 0} 100`}
          transform={`rotate(-90 ${x} ${y})`}
          className="motion-safe:transition-[stroke-dasharray] motion-safe:duration-[1100ms]"
          style={{ transitionTimingFunction: NODE_EASE, transitionDelay: `${delayMs}ms` }}
        />
      ) : null}
    </>
  );
}

export interface KnowledgeMapGraphProps {
  readonly overview: KnowledgeMapOverview;
  readonly selectedSectionId: string | null;
  readonly onSelectSection: (sectionId: string) => void;
  /** Subject whose sections are highlighted (the rest dim), or `null` for all. */
  readonly focusedAreaCode: TopcitModuleCode | null;
  readonly onFocusArea: (code: TopcitModuleCode | null) => void;
}

/**
 * @description The Knowledge Map: the student at the center, the four TOPCIT subjects on the inner
 * ring, and every syllabus section on the outer ring, each node ringed by its mastery and colored
 * by its status against the student's own goal (never anyone else's — design rule #1). Nodes pop
 * in center-out with a stagger, edges draw themselves, and rings fill from zero; all of it is
 * `motion-safe:` and compositor-only. Selecting a subject dims the others; selecting a section
 * hands it to the detail panel. Every node is a keyboard-focusable button with a full spoken
 * label, and the SVG scales to any width through its viewBox.
 */
export function KnowledgeMapGraph({
  overview,
  selectedSectionId,
  onSelectSection,
  focusedAreaCode,
  onFocusArea,
}: KnowledgeMapGraphProps): React.JSX.Element {
  const ready = useAfterFirstPaint();
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const placed = useMemo(() => layout(overview.areas), [overview.areas]);
  const hovered = placed.sections.find((entry) => entry.section.id === hoveredId) ?? null;

  const sectionDelay = (index: number): number => 260 + index * 22;
  const areaDelay = (index: number): number => 120 + index * 70;

  const activate =
    (action: () => void) =>
    (event: React.KeyboardEvent): void => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        action();
      }
    };

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[640px]">
      <svg
        viewBox={`0 0 ${VIEW} ${VIEW}`}
        className="size-full overflow-visible select-none"
        role="group"
        aria-label={`Knowledge Map: ${overview.practicedTopicCount} of ${overview.totalTopicCount} topics practiced`}
      >
        {/* Guide rings */}
        <circle
          cx={CENTER}
          cy={CENTER}
          r={R_AREA}
          fill="none"
          stroke="var(--pb-border)"
          strokeWidth={1}
        />
        <circle
          cx={CENTER}
          cy={CENTER}
          r={R_SECTION}
          fill="none"
          stroke="var(--pb-border)"
          strokeWidth={1}
          strokeDasharray="4 6"
        />

        {/* Edges: center → subject, subject → section */}
        <g fill="none" strokeLinecap="round">
          {placed.areas.map(({ area, x, y, index }) => (
            <path
              key={`edge-${area.code}`}
              d={`M ${CENTER} ${CENTER} L ${x} ${y}`}
              stroke="var(--pb-border-strong)"
              strokeWidth={2}
              pathLength={1}
              strokeDasharray="1"
              className="transition-opacity duration-300 motion-safe:animate-[knowledge-edge-draw_620ms_ease-out_both]"
              style={{
                animationDelay: `${areaDelay(index) - 60}ms`,
                opacity: focusedAreaCode && focusedAreaCode !== area.code ? 0.25 : 1,
              }}
            />
          ))}
          {placed.sections.map((entry) => {
            const area = placed.areas.find((candidate) => candidate.area.code === entry.areaCode)!;
            const dimmed = focusedAreaCode !== null && focusedAreaCode !== entry.areaCode;
            const highlighted =
              entry.section.id === selectedSectionId || entry.section.id === hoveredId;
            return (
              <path
                key={`edge-${entry.section.id}`}
                d={`M ${area.x} ${area.y} Q ${entry.cx} ${entry.cy} ${entry.x} ${entry.y}`}
                stroke={
                  highlighted
                    ? MASTERY_STATUS_STYLE[entry.section.status].color
                    : 'var(--pb-border)'
                }
                strokeWidth={highlighted ? 2.5 : 1.5}
                pathLength={1}
                strokeDasharray="1"
                className="transition-[opacity,stroke] duration-300 motion-safe:animate-[knowledge-edge-draw_700ms_ease-out_both]"
                style={{
                  animationDelay: `${sectionDelay(entry.index) - 80}ms`,
                  opacity: dimmed ? 0.2 : 1,
                }}
              />
            );
          })}
        </g>

        {/* Center: overall mastery */}
        <g
          className="motion-safe:animate-[knowledge-node-in_560ms_both]"
          style={{
            transformBox: 'fill-box',
            transformOrigin: 'center',
            animationTimingFunction: NODE_EASE,
          }}
        >
          <circle cx={CENTER} cy={CENTER} r={CENTER_RADIUS} fill="var(--pb-ink)" />
          <MasteryRing
            x={CENTER}
            y={CENTER}
            r={CENTER_RADIUS - 9}
            percent={overview.overallPercent}
            color="var(--pb-green-500)"
            width={6}
            ready={ready}
            delayMs={150}
          />
          <text
            x={CENTER}
            y={CENTER + 4}
            textAnchor="middle"
            className="fill-pb-surface text-[34px] font-bold"
          >
            {overview.overallPercent === null ? '—' : `${overview.overallPercent}%`}
          </text>
          <text
            x={CENTER}
            y={CENTER + 28}
            textAnchor="middle"
            className="fill-pb-surface text-[13px] font-medium opacity-70"
          >
            overall
          </text>
        </g>

        {/* Subjects */}
        {placed.areas.map(({ area, x, y, index }) => {
          const style = MASTERY_STATUS_STYLE[area.status];
          const focused = focusedAreaCode === area.code;
          const dimmed = focusedAreaCode !== null && !focused;
          const toggle = (): void => onFocusArea(focused ? null : area.code);
          return (
            <g
              key={area.code}
              className="motion-safe:animate-[knowledge-node-in_560ms_both]"
              style={{
                transformBox: 'fill-box',
                transformOrigin: 'center',
                animationDelay: `${areaDelay(index)}ms`,
                animationTimingFunction: NODE_EASE,
              }}
            >
              <g
                role="button"
                tabIndex={0}
                aria-pressed={focused}
                aria-label={`${area.code} ${area.name}: ${
                  area.masteryPercent === null ? 'not started' : `${area.masteryPercent}% mastery`
                }, ${area.practicedTopicCount} of ${area.topicCount} topics practiced. ${
                  focused ? 'Showing only this subject.' : 'Show only this subject.'
                }`}
                onClick={toggle}
                onKeyDown={activate(toggle)}
                className="cursor-pointer outline-none transition-[scale,opacity] duration-300 hover:scale-105 focus-visible:scale-105 [transform-box:fill-box] [transform-origin:center]"
                style={{ opacity: dimmed ? 0.35 : 1, transitionTimingFunction: NODE_EASE }}
              >
                <circle
                  cx={x}
                  cy={y}
                  r={AREA_RADIUS}
                  fill={focused ? style.softBg : 'var(--pb-surface)'}
                  stroke={focused ? style.color : 'var(--pb-border)'}
                  strokeWidth={focused ? 2.5 : 1.5}
                  className="transition-[fill,stroke] duration-300"
                />
                <MasteryRing
                  x={x}
                  y={y}
                  r={AREA_RADIUS - 8}
                  percent={area.masteryPercent}
                  color={style.color}
                  width={6}
                  ready={ready}
                  delayMs={areaDelay(index) + 200}
                />
                <text
                  x={x}
                  y={y - 2}
                  textAnchor="middle"
                  className="fill-pb-ink text-[22px] font-bold"
                >
                  {area.code}
                </text>
                <text
                  x={x}
                  y={y + 19}
                  textAnchor="middle"
                  className="text-[13px] font-semibold"
                  fill={style.text}
                >
                  {area.masteryPercent === null ? 'new' : `${area.masteryPercent}%`}
                </text>
              </g>
            </g>
          );
        })}

        {/* Sections */}
        {placed.sections.map((entry) => {
          const { section } = entry;
          const style = MASTERY_STATUS_STYLE[section.status];
          const selected = section.id === selectedSectionId;
          const dimmed = focusedAreaCode !== null && focusedAreaCode !== entry.areaCode;
          const notStarted = section.masteryPercent === null;
          const select = (): void => onSelectSection(section.id);
          return (
            <g
              key={section.id}
              className="motion-safe:animate-[knowledge-node-in_520ms_both]"
              style={{
                transformBox: 'fill-box',
                transformOrigin: 'center',
                animationDelay: `${sectionDelay(entry.index)}ms`,
                animationTimingFunction: NODE_EASE,
              }}
            >
              <g
                role="button"
                tabIndex={0}
                aria-pressed={selected}
                aria-label={`Section ${entry.positionInArea} ${section.name}: ${
                  notStarted ? 'not started' : `${section.masteryPercent}% mastery`
                }, ${style.label}, ${section.practicedTopicCount} of ${section.topicCount} topics practiced`}
                onClick={select}
                onKeyDown={activate(select)}
                // Tooltips are for mouse and keyboard only — a tap opens the detail panel instead,
                // and a tooltip left behind by a tap would just cover the map.
                onPointerEnter={(event) => {
                  if (event.pointerType === 'mouse') setHoveredId(section.id);
                }}
                onPointerLeave={() => setHoveredId(null)}
                onFocus={(event) => {
                  if (event.currentTarget.matches(':focus-visible')) setHoveredId(section.id);
                }}
                onBlur={() => setHoveredId(null)}
                className={`cursor-pointer outline-none transition-[scale,opacity] duration-300 hover:scale-[1.18] focus-visible:scale-[1.18] [transform-box:fill-box] [transform-origin:center] ${
                  selected ? 'scale-[1.18]' : ''
                }`}
                style={{ opacity: dimmed ? 0.25 : 1, transitionTimingFunction: NODE_EASE }}
              >
                {selected ? (
                  <circle
                    cx={entry.x}
                    cy={entry.y}
                    r={SECTION_RADIUS + 9}
                    fill={style.softBg}
                    stroke={style.color}
                    strokeOpacity={0.45}
                    strokeWidth={1.5}
                  />
                ) : null}
                <circle
                  cx={entry.x}
                  cy={entry.y}
                  r={SECTION_RADIUS}
                  fill="var(--pb-surface)"
                  stroke={notStarted ? 'var(--pb-border-strong)' : 'none'}
                  strokeDasharray={notStarted ? '3 3' : undefined}
                  strokeWidth={1.5}
                />
                <MasteryRing
                  x={entry.x}
                  y={entry.y}
                  r={SECTION_RADIUS - 3}
                  percent={section.masteryPercent}
                  color={style.color}
                  width={5}
                  ready={ready}
                  delayMs={sectionDelay(entry.index) + 220}
                />
                <text
                  x={entry.x}
                  y={entry.y + 4.5}
                  textAnchor="middle"
                  className="text-[13px] font-bold"
                  fill={notStarted ? 'var(--pb-faint)' : 'var(--pb-ink)'}
                >
                  {entry.positionInArea}
                </text>
              </g>
            </g>
          );
        })}
      </svg>

      {/* Hover/focus tooltip — HTML over the SVG, positioned in the same 0–100% space. */}
      {hovered ? (
        <div
          className="pointer-events-none absolute z-10"
          style={{
            left: `${(hovered.x / VIEW) * 100}%`,
            top: `${(hovered.y / VIEW) * 100}%`,
            // Anchor toward the inside near the edges so the tooltip never leaves the map.
            transform: `translate(${
              hovered.x < VIEW * 0.25 ? '-15%' : hovered.x > VIEW * 0.75 ? '-85%' : '-50%'
            }, calc(-100% - 22px))`,
          }}
        >
          <div
            key={hovered.section.id}
            className="w-max max-w-[220px] rounded-xl bg-pb-ink px-3 py-2 text-pb-surface motion-safe:animate-[progress-fade-up_160ms_ease-out_both]"
            style={{ boxShadow: 'var(--pb-shadow-pop)' }}
          >
            <p className="text-[11px] font-semibold text-pb-green-500">{hovered.positionInArea}</p>
            <p className="text-xs leading-snug font-semibold">{hovered.section.name}</p>
            <p className="mt-0.5 text-[11px] opacity-70">
              {hovered.section.masteryPercent === null
                ? 'Not started yet'
                : `${hovered.section.masteryPercent}% mastery`}{' '}
              · {hovered.section.practicedTopicCount}/{hovered.section.topicCount} topics
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
