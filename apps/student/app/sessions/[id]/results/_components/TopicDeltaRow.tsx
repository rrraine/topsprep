import type { SessionResultTopicDelta } from '@topsprep/types';

export interface TopicDeltaRowProps {
  delta: SessionResultTopicDelta;
}

/**
 * @description One chosen topic in a Library practice's "This session" card — the same look as
 * `DomainDeltaRow`: the topic, "Mastery N% → N%" with "N of M correct", the mastery bar and the
 * signed change. A chosen topic with nothing answered is muted, "Not answered in this session".
 */
export function TopicDeltaRow({ delta }: TopicDeltaRowProps): React.JSX.Element {
  const change = delta.to - delta.from;
  const up = change >= 0;
  const correctLine = `${delta.correct} of ${delta.total} correct`;

  return (
    <div className="flex items-center gap-3 py-2">
      <div className="min-w-0 flex-1">
        <p
          className={`truncate text-[13px] font-bold ${delta.inSession ? 'text-pb-ink' : 'text-pb-muted'}`}
        >
          {delta.name}
        </p>
        <p className="text-[12px] text-pb-muted">
          {delta.inSession ? `Mastery ${delta.from}% → ${delta.to}%` : `Mastery ${delta.to}%`} ·{' '}
          {correctLine}
        </p>
      </div>
      <div
        className="h-2 w-24 shrink-0 overflow-hidden rounded-full bg-pb-surface-3"
        role="meter"
        aria-label={`${delta.name} mastery`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={delta.to}
      >
        <div
          className={`h-full rounded-full ${
            !delta.inSession ? 'bg-pb-border-strong' : up ? 'bg-pb-green-500' : 'bg-pb-red-300'
          }`}
          style={{ width: `${delta.to}%` }}
        />
      </div>
      {delta.inSession ? (
        <span
          className={`w-12 shrink-0 text-right text-[12px] font-bold ${up ? 'text-pb-green-700' : 'text-pb-red-700'}`}
        >
          {up ? '↑' : '↓'} {Math.abs(change)}%
        </span>
      ) : (
        <span className="shrink-0 text-right text-[12px] text-pb-muted">
          Not answered in this session
        </span>
      )}
    </div>
  );
}
