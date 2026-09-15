export type AnswerSaveState = 'idle' | 'saving' | 'saved' | 'error';

/**
 * @description Small inline "Saving…/Saved" text shown near an answer area while its autosave
 * mutation is in flight or has just settled — used instead of a toast for every keystroke (Mock
 * Exam and Practice/Zen both debounce into this same indicator; Practice/Zen additionally toasts
 * on a hard failure, which this indicator doesn't handle itself).
 */
export function SaveIndicator({ state }: { state: AnswerSaveState }): React.JSX.Element | null {
  if (state === 'idle') return null;
  return (
    <p
      className={`text-[11px] font-medium transition-opacity duration-150 ${
        state === 'error' ? 'text-[#c0392b]' : 'text-[#99a1af]'
      }`}
      role="status"
    >
      {state === 'saving' ? 'Saving…' : state === 'saved' ? 'Saved' : "Couldn't save — retrying…"}
    </p>
  );
}
