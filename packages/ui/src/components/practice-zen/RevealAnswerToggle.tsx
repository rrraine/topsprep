'use client';

export interface RevealAnswerToggleProps {
  revealed: boolean;
  onToggle: () => void;
  /** Shows the "Recommended for new topics" chip beside the slider while hidden — short-answer
   *  questions only. Omit for MCQ, which has no such chip. */
  showNewTopicBadge?: boolean;
  className?: string;
}

/**
 * @description Hide/Reveal slider for the answer-and-explanation accordion trigger (Standards
 * §6.1: toggles MUST be `<button role="switch" aria-checked aria-label>`). A single pill switch
 * with both state labels always visible and a sliding highlight behind whichever is active,
 * replacing the old chevron button. Shared by `McqPractice` and `ShortAnswerPractice` (Zen Mode
 * and TARGETED sessions use the same template) so the two controls never drift apart visually.
 */
export function RevealAnswerToggle({
  revealed,
  onToggle,
  showNewTopicBadge = false,
  className = '',
}: Readonly<RevealAnswerToggleProps>): React.JSX.Element {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <button
        type="button"
        role="switch"
        aria-checked={revealed}
        aria-label="Reveal answer and explanation"
        onClick={onToggle}
        className="relative inline-flex h-10 w-[168px] shrink-0 items-center rounded-full border border-pb-border bg-pb-surface-2 p-1 transition-colors duration-150 active:scale-[0.99]"
      >
        <span
          className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-pb-green-500 transition-transform duration-200"
          style={{ transform: revealed ? 'translateX(100%)' : 'translateX(0)' }}
        />
        <span
          className={`relative z-[1] flex-1 text-center text-[13px] font-semibold transition-colors duration-200 ${
            revealed ? 'text-pb-faint' : 'text-pb-surface'
          }`}
        >
          Hide
        </span>
        <span
          className={`relative z-[1] flex-1 text-center text-[13px] font-semibold transition-colors duration-200 ${
            revealed ? 'text-pb-surface' : 'text-pb-faint'
          }`}
        >
          Reveal
        </span>
      </button>
      {showNewTopicBadge && !revealed ? (
        <span className="shrink-0 rounded-md bg-pb-green-50 px-1.5 py-0.5 text-[10px] font-semibold text-pb-green-700">
          Recommended for new topics
        </span>
      ) : null}
    </div>
  );
}
