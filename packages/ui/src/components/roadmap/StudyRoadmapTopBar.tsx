import { PebbleMarkIcon } from '../icons/PebbleMarkIcon';
import { PbWordmark } from '../pebble/PbBrand';

/**
 * @description Plain brand header for the roadmap results screen (`screenshots/07-roadmap.jpg`):
 * the bare mark + "pebble" wordmark, left-aligned — no breadcrumb, no page label, no progress
 * rule underneath (this screen isn't part of the onboarding step sequence).
 */
export function StudyRoadmapTopBar(): React.JSX.Element {
  return (
    <div className="flex h-14 w-full shrink-0 items-center gap-2 bg-pb-surface px-6">
      <PebbleMarkIcon className="h-[26px] w-[22px] text-pb-ink" />
      <PbWordmark className="text-[16px]" />
    </div>
  );
}
