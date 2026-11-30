'use client';

import type { ReactNode } from 'react';

export interface MockExamLayoutProps {
  /** The exam header (`<MockExamHeader />`). */
  readonly header: ReactNode;
  /** The left question list (`<MockExamSidebar />`), spanning the full body height. */
  readonly sidebar: ReactNode;
  /** The right-edge M1–M4 tabs (`<MockExamModuleTabs />`). Omitted, the main column takes the
   *  space and there is no tab rail (Simulation Exam). */
  readonly moduleTabs?: ReactNode;
  /** Shown at the right of the "Problem solving area" line, e.g. "M1 · Software Development". */
  readonly areaLabel?: ReactNode;
  /** The current question (`<MockExamQuestion />`) and anything shown under it. */
  readonly children: ReactNode;
  /** Docked tool panels (the Diagram tool), under the question area. */
  readonly docks?: ReactNode;
  /** The footer's tool buttons, at its left. */
  readonly footerTools?: ReactNode;
  readonly currentIndex: number;
  readonly totalQuestions: number;
  readonly onJumpTo: (index: number) => void;
  /** End session — the caller decides whether to confirm first. */
  readonly onFinish: () => void;
  readonly finishing: boolean;
  /** Floating tool popovers and dialogs, rendered over the whole screen. */
  readonly overlays?: ReactNode;
}

const NAV_BUTTON_CLASS =
  'h-9 shrink-0 rounded-full border-[1.5px] border-pb-ink bg-pb-surface px-3.5 text-[12px] whitespace-nowrap sm:px-[18px] font-semibold text-pb-ink transition-colors duration-200 hover:bg-pb-surface-3 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-pb-surface';

/**
 * @description The exam screen frame shared by the Mock Exam and the TOPCIT Simulation Exam
 * (prototype `isExam`; SCREEN_SPECS.md §S8): header, the left question list spanning the body,
 * the dotted problem-solving area (with any docked tool under it), the optional right-edge M1–M4
 * tabs, and a footer with tool buttons, Previous/Next and End session. Purely presentational —
 * the caller owns the current index, answers and submission.
 */
export function MockExamLayout({
  header,
  sidebar,
  moduleTabs,
  areaLabel,
  children,
  docks,
  footerTools,
  currentIndex,
  totalQuestions,
  onJumpTo,
  onFinish,
  finishing,
  overlays,
}: MockExamLayoutProps): React.JSX.Element {
  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-pb-surface text-[13px] text-pb-ink">
      {header}

      {/* Columns aside | main | tabs, rows 1fr auto. The question list spans both rows, so it runs
       * the full height of the exam body; the footer sits in row 2 from column 2 to the end,
       * beside the list and under the main column plus the module tabs. Below `lg` there is no
       * list or tabs, so the footer simply spans the one column. */}
      <div
        className={`relative grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)_auto] ${
          moduleTabs
            ? 'lg:grid-cols-[268px_minmax(0,1fr)_60px]'
            : 'lg:grid-cols-[268px_minmax(0,1fr)]'
        }`}
      >
        {sidebar}

        {/* Main column: the question area, with the docked Diagram panel (if open) under
         * it. The panel lives here, not in the footer, so it never covers the list or the tabs. */}
        <div className="flex min-h-0 min-w-0 flex-col lg:col-start-2 lg:row-start-1">
          <main className="flex min-h-0 flex-1 flex-col gap-3 overflow-auto bg-pb-surface-2 bg-[radial-gradient(rgba(53,53,53,0.1)_1px,transparent_1px)] bg-size-[16px_16px] px-[22px] pt-[18px] pb-[22px]">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[12px] font-bold">Problem solving area</span>
              {areaLabel ? <span className="text-[12px] text-pb-muted">{areaLabel}</span> : null}
            </div>
            {children}
          </main>

          {docks}
        </div>

        {moduleTabs}

        {/* 16px padding, 8px gap, nowrap buttons — "End session" never clips. Phones: compact
         * "‹" / "›" / "End" labels and no divider, so the row fits a 375px screen. */}
        <footer className="relative col-span-full flex items-center gap-2 border-t border-pb-border bg-pb-surface p-4 lg:col-span-1 lg:col-start-2 lg:col-end-[-1] lg:row-start-2">
          <div className="hidden md:block">{footerTools}</div>
          <div className="flex-1" />
          <button
            type="button"
            onClick={() => onJumpTo(currentIndex - 1)}
            disabled={currentIndex === 0}
            className={NAV_BUTTON_CLASS}
            aria-label="Previous question"
          >
            <span aria-hidden="true" className="sm:hidden">
              ‹
            </span>
            <span aria-hidden="true" className="hidden sm:inline">
              ‹ Previous
            </span>
          </button>
          <button
            type="button"
            onClick={() => onJumpTo(currentIndex + 1)}
            disabled={currentIndex === totalQuestions - 1}
            className={NAV_BUTTON_CLASS}
            aria-label="Next question"
          >
            <span aria-hidden="true" className="sm:hidden">
              ›
            </span>
            <span aria-hidden="true" className="hidden sm:inline">
              Next ›
            </span>
          </button>
          <span className="mx-1 hidden h-[22px] w-px bg-pb-border sm:block" />
          <button
            type="button"
            onClick={onFinish}
            disabled={finishing}
            className="h-9 shrink-0 rounded-full border-[1.5px] border-pb-red-600 bg-pb-red-600 px-5 text-[12px] font-semibold whitespace-nowrap text-pb-surface transition-colors duration-200 hover:border-pb-red-700 hover:bg-pb-red-700 disabled:cursor-not-allowed disabled:opacity-60 max-sm:px-4"
          >
            {finishing ? (
              'Submitting…'
            ) : (
              <>
                <span className="sm:hidden">End</span>
                <span className="hidden sm:inline">End session</span>
              </>
            )}
          </button>
        </footer>
      </div>

      {overlays}
    </div>
  );
}

/** The layout-shaped loading placeholder for either exam. */
export function MockExamLayoutSkeleton(): React.JSX.Element {
  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-pb-surface" aria-busy="true">
      <div className="flex w-full shrink-0 items-center gap-3 border-b border-pb-border bg-pb-surface/95 px-4 py-2.5 sm:px-6">
        <div className="h-1.5 flex-1 animate-pulse rounded-full bg-pb-surface-3" />
        <div className="h-5 w-16 shrink-0 animate-pulse rounded bg-pb-surface-3" />
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 justify-center px-4 py-8 sm:px-6">
          <div className="flex w-full max-w-[1000px] flex-col gap-5">
            <div className="flex flex-col gap-5 rounded-2xl border border-pb-border bg-pb-surface p-7">
              <div className="h-5 w-3/4 animate-pulse rounded bg-pb-surface-3" />
              <div className="flex flex-col gap-3">
                {[0, 1, 2, 3].map((index) => (
                  <div key={index} className="h-12 animate-pulse rounded-xl bg-pb-surface-2" />
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="hidden w-[200px] shrink-0 border-l border-pb-border bg-pb-surface p-4 lg:block">
          <div className="h-4 w-20 animate-pulse rounded bg-pb-surface-3" />
          <div className="mt-6 grid grid-cols-5 gap-1.5">
            {Array.from({ length: 10 }, (_, index) => (
              <div key={index} className="aspect-square animate-pulse rounded-md bg-pb-surface-3" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** The error-plus-retry panel for either exam. */
export function MockExamLayoutError({
  error,
  onRetry,
}: {
  error: Error | null;
  onRetry: () => void;
}): React.JSX.Element {
  return (
    <div className="flex h-screen w-full flex-col items-center justify-center gap-3 bg-pb-surface px-6 text-center">
      <p className="text-sm font-semibold text-pb-ink">Couldn&apos;t load this exam</p>
      <p className="max-w-[360px] text-xs text-pb-muted">
        {error?.message ?? 'Something went wrong while reaching the exam service.'}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-1 rounded-xl bg-pb-action px-5 py-2.5 text-sm font-semibold text-pb-surface transition-colors duration-150 hover:bg-pb-action-hover active:scale-95"
      >
        Retry
      </button>
    </div>
  );
}
