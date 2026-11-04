export interface SettingsNoticeProps {
  notice: { type: 'success' | 'error'; message: string } | null;
}

/** Inline result line under a save button: green for success, red for errors. */
export function SettingsNotice({ notice }: SettingsNoticeProps): React.JSX.Element | null {
  if (!notice) return null;
  return (
    <p
      role={notice.type === 'error' ? 'alert' : 'status'}
      className={`text-xs font-semibold ${notice.type === 'success' ? 'text-pb-green-700' : 'text-pb-red-600'}`}
    >
      {notice.message}
    </p>
  );
}
