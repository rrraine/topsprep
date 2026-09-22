'use client';

// Throwaway animation-review page for OwlLoaderV2 — not linked from any nav. Delete this route
// before merging (or gate it behind `NODE_ENV !== 'production'` if it's worth keeping around).

import { useState } from 'react';
import {
  AiExplanationPanel,
  FullPageOwlLoader,
  OwlActionOverlay,
  OwlLoaderV2,
  type OwlActionOverlayState,
  type OwlLoaderState,
} from '@topsprep/ui';

const STATES: readonly OwlLoaderState[] = ['waking', 'processing', 'success', 'error'];
const OVERLAY_STATES: readonly OwlActionOverlayState[] = ['processing', 'success', 'error'];

export default function OwlPreviewPage(): React.JSX.Element {
  const [activeState, setActiveState] = useState<OwlLoaderState>('processing');
  // Bumping this key remounts the mascot so single-shot states (waking/success/error) replay
  // instead of sitting frozen on their `forwards`-filled end frame.
  const [replayKey, setReplayKey] = useState(0);

  const [overlayState, setOverlayState] = useState<OwlActionOverlayState>('processing');
  const [overlayBackdrop, setOverlayBackdrop] = useState<'white-fade' | 'none'>('white-fade');

  const [showFullPage, setShowFullPage] = useState(false);
  const [fullPageComplete, setFullPageComplete] = useState(false);

  function launchFullPagePreview(): void {
    setFullPageComplete(false);
    setShowFullPage(true);
    setTimeout(() => setFullPageComplete(true), 3000);
  }

  return (
    <div className="flex min-h-screen w-full flex-col items-center gap-8 bg-navy p-10">
      <h1 className="text-lg font-semibold text-cream">OwlLoaderV2 preview</h1>

      <div className="flex gap-2">
        {STATES.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => {
              setActiveState(s);
              setReplayKey((k) => k + 1);
            }}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              activeState === s
                ? 'bg-gold text-navy-dark'
                : 'bg-white/10 text-cream hover:bg-white/20'
            }`}
          >
            {s}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setReplayKey((k) => k + 1)}
          className="rounded-lg border border-white/20 px-3 py-1.5 text-sm font-medium text-cream hover:bg-white/10"
        >
          Replay
        </button>
      </div>

      <div className="flex flex-wrap items-end justify-center gap-10">
        <div className="flex flex-col items-center gap-2">
          <OwlLoaderV2 key={`large-${replayKey}`} state={activeState} size={220} />
          <span className="text-xs text-cream/60">size 220 (full-page scale)</span>
        </div>
        <div className="flex flex-col items-center gap-2">
          <OwlLoaderV2 key={`compact-${replayKey}`} state={activeState} size={88} />
          <span className="text-xs text-cream/60">size 88 (in-page/action scale)</span>
        </div>
      </div>

      <p className="max-w-md text-center text-xs text-cream/50">
        Toggle OS/browser &quot;reduce motion&quot; and switch states again to check the static
        fallback poses. &quot;waking&quot;, &quot;success&quot;, and &quot;error&quot; are
        single-shot — use Replay to watch them again without changing state.
      </p>

      <div className="w-full max-w-sm">
        <p className="pb-2 text-xs text-cream/60">AiExplanationPanel (loading, real component)</p>
        <AiExplanationPanel status="loading" explanation={null} />
      </div>

      <div className="flex w-full max-w-lg flex-col items-center gap-3">
        <p className="text-xs text-cream/60">OwlActionOverlay</p>
        <div className="flex gap-2">
          {OVERLAY_STATES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setOverlayState(s)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                overlayState === s
                  ? 'bg-gold text-navy-dark'
                  : 'bg-white/10 text-cream hover:bg-white/20'
              }`}
            >
              {s}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setOverlayBackdrop((b) => (b === 'white-fade' ? 'none' : 'white-fade'))}
            className="rounded-lg border border-white/20 px-3 py-1.5 text-sm font-medium text-cream hover:bg-white/10"
          >
            backdrop: {overlayBackdrop}
          </button>
        </div>
        <div className="relative h-40 w-full overflow-hidden rounded-xl bg-white/90 p-4">
          <p className="text-sm text-[#1e3a8a]">
            Placeholder page content sitting underneath the overlay, to check the dim/blur reads
            correctly against real content.
          </p>
          <OwlActionOverlay
            state={overlayState}
            backdrop={overlayBackdrop}
            srLabel={`Preview: ${overlayState}`}
          />
        </div>
      </div>

      <div className="flex flex-col items-center gap-3">
        <p className="text-xs text-cream/60">FullPageOwlLoader</p>
        <button
          type="button"
          onClick={launchFullPagePreview}
          className="rounded-lg border border-white/20 px-3 py-1.5 text-sm font-medium text-cream hover:bg-white/10"
        >
          Show (auto-completes in 3s, plays Ready, then dismisses)
        </button>
      </div>

      {showFullPage ? (
        <FullPageOwlLoader complete={fullPageComplete} onDone={() => setShowFullPage(false)} />
      ) : null}
    </div>
  );
}
