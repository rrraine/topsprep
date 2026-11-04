export type StudySequenceTag = 'Start Here' | 'Priority';

export interface StudySequenceItemData {
  id: string;
  title: string;
  subtitle: string;
  tag?: StudySequenceTag;
}

export interface StudySequenceListProps {
  heading?: string;
  subheading?: string;
  items: StudySequenceItemData[];
}

/**
 * @description "Study sequence" card (prototype `rmSeq`): a vertical numbered timeline of roadmap
 * topics in planned order. The first step's number is filled ink and carries the "Start here"
 * chip; the rest are outlined, joined by a thin connector line that stops after the last step.
 * Only "Start here" renders as a chip — the prototype's sequence doesn't tag priorities (the Focus
 * areas card above already flags those per domain).
 * @param props - Heading copy and the ordered list of sequence items.
 */
export function StudySequenceList({
  heading = 'Study sequence',
  subheading = 'Suggested lessons, in the order Pebble will plan them.',
  items,
}: StudySequenceListProps): React.JSX.Element {
  return (
    <section className="flex flex-col rounded-[20px] border border-pb-border bg-pb-surface px-[22px] pt-5 pb-1">
      <div className="mb-[18px]">
        <h3 className="text-[15px] font-bold text-pb-ink">{heading}</h3>
        <p className="mt-1 text-[12px] text-pb-muted">{subheading}</p>
      </div>

      <ol>
        {items.map((item, index) => {
          const first = index === 0;
          const last = index === items.length - 1;
          return (
            <li key={item.id} className="grid grid-cols-[30px_minmax(0,1fr)_auto] gap-x-3.5">
              <div className="flex flex-col items-center">
                <span
                  className={`flex size-[30px] shrink-0 items-center justify-center rounded-full border text-[12px] font-bold ${
                    first
                      ? 'border-pb-ink bg-pb-ink text-pb-surface'
                      : 'border-pb-border-strong bg-pb-surface text-pb-ink'
                  }`}
                >
                  {index + 1}
                </span>
                <span
                  aria-hidden="true"
                  className={`min-h-3.5 w-[1.5px] flex-1 ${last ? 'bg-transparent' : 'bg-pb-border-strong'}`}
                />
              </div>
              <div className="flex min-w-0 flex-col gap-1 pt-[5px] pb-5">
                <span className="text-[14px] font-bold text-pb-ink">{item.title}</span>
                <span className="text-[12px] text-pb-muted">{item.subtitle}</span>
              </div>
              <div className="pt-1">
                {item.tag === 'Start Here' ? (
                  <span className="rounded-full bg-pb-green-100 px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap text-pb-green-700">
                    Start here
                  </span>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
