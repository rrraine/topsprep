'use client';

import type { StudyPlanTopic, TopcitModuleCode } from '@topsprep/types';
import { useState } from 'react';
import { ArrowRightIcon } from '../icons/ArrowRightIcon';
import { ChevronDownIcon } from '../icons/ChevronDownIcon';
import { ClipboardIcon } from '../icons/ClipboardIcon';
import { CodeIcon } from '../icons/CodeIcon';
import { DatabaseIcon } from '../icons/DatabaseIcon';
import { ShieldIcon } from '../icons/ShieldIcon';

// ---------------------------------------------------------------------------
// Your Priority
// ---------------------------------------------------------------------------

export interface StudyPriorityCardProps {
  /** `null` until there's a personalized recommendation — renders the pretest prompt instead. */
  readonly topicName: string | null;
  readonly moduleLabel: string | null;
  readonly competencyPercent: number | null;
  readonly reasonText: string | null;
  readonly recommendedTopicCount: number;
  readonly estimatedMinutes: number;
  /** Called when Continue is clicked. The host may route to the placeholder session before a
   *  personalized recommendation exists. */
  readonly onContinue?: () => void;
}

/**
 * @description "Your Priority" hero card: the single top recommended topic, its module tag,
 * competency bar, and a "Continue" CTA. The CTA remains available in the empty state so the
 * placeholder Study Session can be reviewed before the recommendation service is connected.
 * @param props - The priority recommendation (nullable until the pretest/adaptive engine has run).
 */
export function StudyPriorityCard({
  topicName,
  moduleLabel,
  competencyPercent,
  reasonText,
  recommendedTopicCount,
  estimatedMinutes,
  onContinue,
}: StudyPriorityCardProps): React.JSX.Element {
  const percent = competencyPercent ?? 0;
  return (
    <div className="flex flex-col gap-4 rounded-2xl bg-navy p-6 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        {moduleLabel ? (
          <p className="text-xs font-semibold tracking-[0.3px] text-gold uppercase">
            {moduleLabel}
          </p>
        ) : null}

        <p className="font-heading text-lg font-bold text-white">
          {topicName ?? "You don't have a priority yet"}
        </p>

        <p className="text-sm text-[#c9cfdb]">
          {topicName
            ? `${percent}% competency · ${reasonText ?? 'Recommended based on your progress.'}`
            : 'Complete your pretest to get a personalized recommendation.'}
        </p>

        <div className="h-1.5 w-full max-w-[520px] rounded-full bg-white/15">
          <div
            className="h-full rounded-full bg-gold transition-[width] duration-300 ease-out"
            style={{ width: `${percent}%` }}
          />
        </div>

        <p className="text-xs text-[#99a1af]">
          {recommendedTopicCount > 0
            ? `${recommendedTopicCount} recommended topics · ~${estimatedMinutes} min`
            : 'No recommended topics yet'}
        </p>
      </div>

      <button
        type="button"
        onClick={onContinue}
        className="flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-gold px-5 text-sm font-semibold text-[#101828] transition-colors hover:bg-gold/90"
      >
        Continue
        <ArrowRightIcon className="size-4" />
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// TOPCIT Syllabus module summaries
// ---------------------------------------------------------------------------

export interface SyllabusModuleCardProps {
  readonly code: TopcitModuleCode;
  readonly name: string;
  readonly questionsCompleted: number;
  readonly questionsTotal: number;
}

const MODULE_ICON: Record<TopcitModuleCode, React.ComponentType<{ className?: string }>> = {
  M1: CodeIcon,
  M2: DatabaseIcon,
  M3: ShieldIcon,
  M4: ClipboardIcon,
};

const MODULE_COLOR_CLASSES: Record<TopcitModuleCode, { bg: string; text: string; bar: string }> = {
  M1: { bg: 'bg-[#fbe4ef]', text: 'text-[#a3184f]', bar: 'bg-[#e691b8]' },
  M2: { bg: 'bg-[#e3f5e6]', text: 'text-[#1f7a3d]', bar: 'bg-[#7fcf95]' },
  M3: { bg: 'bg-[#e3f0fb]', text: 'text-[#1f5f9e]', bar: 'bg-[#7fb3e0]' },
  M4: { bg: 'bg-[#f5ead9]', text: 'text-[#8a5a24]', bar: 'bg-[#e0be82]' },
};

/**
 * @description One "TOPCIT Syllabus" summary card: module icon/code, name, a
 * questions-completed fraction, and a progress bar. Renders "0/0" and an empty bar whenever
 * either count is 0 — this is per-student progress, not syllabus content, so it must never show
 * a mock fraction before the student has actually answered anything in this module.
 * @param props - The module's identity and completion counts.
 */
export function SyllabusModuleCard({
  code,
  name,
  questionsCompleted,
  questionsTotal,
}: SyllabusModuleCardProps): React.JSX.Element {
  const Icon = MODULE_ICON[code];
  const colors = MODULE_COLOR_CLASSES[code];
  const percent = questionsTotal > 0 ? (questionsCompleted / questionsTotal) * 100 : 0;

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-3 rounded-2xl border border-[#f3f4f6] bg-white p-4">
      <div className="flex items-start justify-between">
        <span
          className={`flex size-9 items-center justify-center rounded-lg ${colors.bg} ${colors.text}`}
        >
          <Icon className="size-[18px]" />
        </span>
        <span className="text-xs text-[#99a1af]">
          {questionsCompleted}/{questionsTotal}
        </span>
      </div>

      <div>
        <p className={`text-xs font-bold ${colors.text}`}>{code}</p>
        <p className="text-sm font-semibold text-[#101828]">{name}</p>
      </div>

      <div className="h-1.5 w-full rounded-full bg-[#f3f4f6]">
        <div className={`h-full rounded-full ${colors.bar}`} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Topic list
// ---------------------------------------------------------------------------

const STATUS_META: Record<
  StudyPlanTopic['status'],
  { label: string; dotClass: string; textClass: string }
> = {
  'not-started': { label: 'Not Started', dotClass: 'bg-[#d1d5dc]', textClass: 'text-[#6a7282]' },
  developing: { label: 'Developing', dotClass: 'bg-[#e3a53f]', textClass: 'text-[#b45309]' },
  strong: { label: 'Strong', dotClass: 'bg-[#3fae5e]', textClass: 'text-[#1f7a3d]' },
  priority: { label: 'Priority', dotClass: 'bg-[#e7645a]', textClass: 'text-[#c0392b]' },
};

export interface TopicListProps {
  readonly topics: StudyPlanTopic[];
  /** Starts a Study Area session on the topic — shown in each row's expanded panel when set. */
  readonly onPracticeTopic?: (topicId: string) => void;
}

/**
 * @description Expandable topic list: a header with the topic/practiced counts and Expand
 * All/Collapse All controls, then one row per topic with a status dot+label, competency bar, and
 * a chevron toggling a small detail panel. Expand/collapse state is entirely local — there's no
 * per-topic detail content from the backend yet, so the expanded panel is a placeholder, but the
 * interaction itself is fully functional even against empty/placeholder rows.
 * @param props - The topic list (static syllabus names with per-student status/competency).
 */
export function TopicList({ topics, onPracticeTopic }: TopicListProps): React.JSX.Element {
  const [expandedIds, setExpandedIds] = useState<string[]>([]);

  const practicedCount = topics.filter((topic) => topic.status !== 'not-started').length;

  function toggleTopic(id: string): void {
    setExpandedIds((previous) =>
      previous.includes(id) ? previous.filter((existing) => existing !== id) : [...previous, id],
    );
  }

  if (topics.length === 0) {
    return (
      <div className="flex flex-col items-center gap-1 rounded-2xl border border-dashed border-[#e5e7eb] bg-white px-6 py-10 text-center">
        <p className="text-sm font-semibold text-[#101828]">No topics yet</p>
        <p className="text-xs text-[#99a1af]">Complete your pretest to generate your study plan.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-[#364153]">
          <span className="font-bold text-[#101828]">{topics.length}</span> topics ·{' '}
          <span className="font-bold text-[#101828]">{practicedCount}</span> practiced
        </p>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setExpandedIds(topics.map((topic) => topic.id))}
            className="rounded-full border border-[#e5e7eb] px-3 py-1.5 text-xs font-semibold text-[#364153] hover:bg-[#f9fafb]"
          >
            Expand All
          </button>
          <button
            type="button"
            onClick={() => setExpandedIds([])}
            className="rounded-full border border-[#e5e7eb] px-3 py-1.5 text-xs font-semibold text-[#364153] hover:bg-[#f9fafb]"
          >
            Collapse All
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        {topics.map((topic) => {
          const meta = STATUS_META[topic.status];
          const isExpanded = expandedIds.includes(topic.id);
          const percent = topic.competencyPercent ?? 0;

          return (
            <div
              key={topic.id}
              className={`rounded-xl border bg-white px-4 py-3.5 transition-colors ${
                topic.status === 'priority' ? 'border-[#f0a8c9]/60' : 'border-[#f3f4f6]'
              }`}
            >
              <button
                type="button"
                onClick={() => toggleTopic(topic.id)}
                className="flex w-full items-center gap-3 text-left"
              >
                <span className={`size-2 shrink-0 rounded-full ${meta.dotClass}`} />

                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-semibold text-[#101828]">{topic.name}</p>
                    <span className={`text-xs font-semibold ${meta.textClass}`}>{meta.label}</span>
                  </div>
                  <div className="h-1 w-24 rounded-full bg-[#f3f4f6]">
                    <div
                      className="h-full rounded-full bg-[#22b8cf]"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>

                <p className="shrink-0 text-sm font-semibold text-[#101828]">
                  {topic.competencyPercent !== null ? `${topic.competencyPercent}%` : '—'}
                </p>

                <ChevronDownIcon
                  className={`size-4 shrink-0 text-[#99a1af] transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                />
              </button>

              {isExpanded ? (
                <div className="mt-3 flex items-center justify-between gap-3 border-t border-[#f3f4f6] pt-3">
                  <p className="text-xs text-[#99a1af]">
                    {topic.competencyPercent !== null
                      ? `Estimated mastery: ${topic.competencyPercent}%`
                      : "You haven't practiced this topic yet."}
                  </p>
                  {onPracticeTopic ? (
                    <button
                      type="button"
                      onClick={() => onPracticeTopic(topic.id)}
                      className="shrink-0 rounded-full bg-gold px-3 py-1.5 text-xs font-semibold text-[#101828] hover:bg-gold/90"
                    >
                      Practice this topic
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
