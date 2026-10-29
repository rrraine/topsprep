export type StudySequenceTag = 'Start Here' | 'Priority';

export interface StudySequenceItemData {
  id: string;
  title: string;
  subtitle: string;
  tag?: StudySequenceTag;
}

export interface StudySequenceListProps {
  heading?: string;
  sessionsPlannedLabel?: string;
  items: StudySequenceItemData[];
}

const TAG_CLASSES: Record<StudySequenceTag, string> = {
  'Start Here': 'bg-pb-green-700 text-pb-surface',
  Priority: 'bg-pb-red-50 text-pb-red-700',
};

/**
 * @description "Study sequence" card: a numbered, weakest-first list of roadmap topics, each
 * with a title, its parent module as a subtitle, and an optional "Start Here"/"Priority" tag on
 * the highest-priority rows. Purely presentational — the ordering and tags are supplied by the
 * parent (currently the fixed mock roadmap data).
 * @param props - Heading copy and the ordered list of sequence items.
 */
export function StudySequenceList({
  heading = 'Study Sequence',
  sessionsPlannedLabel,
  items,
}: StudySequenceListProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-pb-border bg-pb-surface p-5">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold tracking-[0.3px] text-pb-faint uppercase">{heading}</p>
        {sessionsPlannedLabel ? (
          <p className="text-xs text-pb-faint">{sessionsPlannedLabel}</p>
        ) : null}
      </div>

      <div className="flex flex-col gap-2">
        {items.map((item, index) => (
          <div
            key={item.id}
            className="flex items-center gap-3 rounded-xl border border-pb-border px-3.5 py-3"
          >
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-pb-surface-3 text-xs font-bold text-pb-muted">
              {index + 1}
            </span>
            <div className="flex min-w-0 flex-1 flex-col">
              <p className="truncate text-sm font-semibold text-pb-ink">{item.title}</p>
              <p className="text-xs text-pb-faint">{item.subtitle}</p>
            </div>
            {item.tag ? (
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase ${TAG_CLASSES[item.tag]}`}
              >
                {item.tag}
              </span>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}
