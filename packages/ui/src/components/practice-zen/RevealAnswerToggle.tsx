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
 * @description One-way "Reveal answer?" trigger for the answer-and-explanation accordion —
 * a borderless, full-width row (the whole row is clickable, not just the text) since revealing
 * is a one-time action with no way back (once shown, the answer can't be hidden again, so there
 * is no "on/off" state to reflect). Renders nothing once `revealed` is true; the parent's own
 * conditional handles showing the revealed content, and the divider above this row is the
 * parent's responsibility too. Shared by `McqPractice` and `ShortAnswerPractice` (Zen Mode and
 * TARGETED sessions use the same template) so the two controls never drift apart visually.
 */
export function RevealAnswerToggle({
  revealed,
  onToggle,
  showNewTopicBadge = false,
  className = '',
}: Readonly<RevealAnswerToggleProps>): React.JSX.Element | null {
  if (revealed) return null;

  return (
    <button
      type="button"
      onClick={onToggle}
      className={`flex w-full items-center justify-center gap-2 py-2.5 transition-colors hover:bg-pb-surface-2 ${className}`}
    >
      <span className="text-sm font-semibold text-pb-green-700 underline underline-offset-2">
        Reveal answer?
      </span>
      {showNewTopicBadge ? (
        <span className="shrink-0 rounded-md bg-pb-green-50 px-1.5 py-0.5 text-[10px] font-semibold text-pb-green-700">
          Recommended for new topics
        </span>
      ) : null}
    </button>
  );
}
