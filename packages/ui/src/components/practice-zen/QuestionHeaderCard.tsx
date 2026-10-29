'use client';

import { useState } from 'react';
import { FlagIcon } from '../icons/FlagIcon';

export interface QuestionHeaderCardProps {
  /** e.g. "M1" — the number tile's content. Omit to hide the tile entirely (live Study Area/Zen
   * sessions don't carry a domain code on their question payload yet, only a topic name). */
  domainCode?: string;
  /** e.g. "Software Development" — muted eyebrow above "Question N". */
  categoryLabel: string;
  questionNumber: number;
  /** e.g. "Multiple choice · 5 pts". */
  typeAndPointsLabel: string;
  flagged: boolean;
  onToggleFlag: () => void;
  /** Standards §6.18 read-only view: Flag renders but does nothing — pass a no-op
   * `onToggleFlag`. */
  readOnly?: boolean;
}

/**
 * @description Question header row (`screenshots/14-zen-question.jpg`,
 * SCREEN_SPECS.md §S7): a domain-code number tile, category + "Question N", an always-outlined
 * red Flag/Flagged pill (not a plain toggle — both states use the same red accent, only the
 * icon/label differ), and the type/points chip on the right. Sits between
 * `<PracticeZenHeader>` and the question card itself.
 */
export function QuestionHeaderCard({
  domainCode,
  categoryLabel,
  questionNumber,
  typeAndPointsLabel,
  flagged,
  onToggleFlag,
  readOnly = false,
}: QuestionHeaderCardProps): React.JSX.Element {
  const [flagPulseKey, setFlagPulseKey] = useState(0);

  function handleToggleFlag(): void {
    setFlagPulseKey((key) => key + 1);
    onToggleFlag();
  }

  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex items-center gap-3.5">
        {domainCode ? (
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-pb-border text-[13px] font-bold text-pb-ink">
            {domainCode}
          </span>
        ) : null}
        <div>
          <p className="text-[12px] text-pb-muted">{categoryLabel}</p>
          <p className="text-[18px] font-bold text-pb-ink">Question {questionNumber}</p>
        </div>
        <button
          type="button"
          onClick={readOnly ? undefined : handleToggleFlag}
          aria-pressed={flagged}
          className="flex shrink-0 items-center gap-1.5 rounded-full border border-pb-red-300 px-3 py-1.5 text-[12px] font-semibold text-pb-red-600 transition-colors duration-150 hover:bg-pb-red-50 active:scale-95"
        >
          <FlagIcon
            key={flagPulseKey}
            className={`size-3 ${flagged ? 'motion-safe:animate-[flag-pulse_260ms_ease-out]' : ''}`}
          />
          {flagged ? 'Flagged' : 'Flag'}
        </button>
      </div>

      <span className="shrink-0 rounded-full bg-pb-green-100 px-2.5 py-1 text-[11px] font-semibold text-pb-green-700">
        {typeAndPointsLabel}
      </span>
    </div>
  );
}
