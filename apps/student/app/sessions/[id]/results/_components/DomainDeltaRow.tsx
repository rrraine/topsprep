import type { SessionResultDomainDelta } from '@topsprep/types';

export interface DomainDeltaRowProps {
  delta: SessionResultDomainDelta;
}

/**
 * @description One domain row in the Results "This session" card (Standards §6.18): a tile with
 * the domain code, its name, "Mastery N% → N%", a mastery bar (same `w-24`/`h-2` meter as the
 * Mock Exam result page's `CompetencyRow`, filled to the domain's current mastery, for a
 * consistent look across both result pages), and the signed change — or, for a domain this
 * session never touched, a muted "Not in this session" row that sorts last.
 */
export function DomainDeltaRow({ delta }: DomainDeltaRowProps): React.JSX.Element {
  if (!delta.inSession) {
    return (
      <div className="flex items-center gap-3 py-2">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-pb-surface-2 text-[11px] font-bold text-pb-muted">
          {delta.code}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-bold text-pb-muted">{delta.name}</p>
          <p className="text-[12px] text-pb-muted">Mastery {delta.to}%</p>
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
            className="h-full rounded-full bg-pb-border-strong"
            style={{ width: `${delta.to}%` }}
          />
        </div>
        <span className="shrink-0 text-right text-[12px] text-pb-muted">Not in this session</span>
      </div>
    );
  }

  const change = delta.to - delta.from;
  const up = change >= 0;

  return (
    <div className="flex items-center gap-3 py-2">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-pb-green-100 text-[11px] font-bold text-pb-green-700">
        {delta.code}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-bold text-pb-ink">{delta.name}</p>
        <p className="text-[12px] text-pb-muted">
          Mastery {delta.from}% → {delta.to}%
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
          className={`h-full rounded-full ${up ? 'bg-pb-green-500' : 'bg-pb-red-300'}`}
          style={{ width: `${delta.to}%` }}
        />
      </div>
      <span
        className={`shrink-0 text-right text-[12px] font-bold ${up ? 'text-pb-green-700' : 'text-pb-red-700'}`}
      >
        {up ? '↑' : '↓'} {Math.abs(change)}%
      </span>
    </div>
  );
}
