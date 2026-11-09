import { RoughNavIcon } from '../RoughNavIcon';
import type { IconProps } from '../icon-props';

/**
 * @description Concept icons for individual TOPCIT subtopics (Library's "N topics" grain /
 * Dashboard's `FocusAreaItem`), one per recurring syllabus concept rather than per literal
 * subtopic — picked via keyword match in `topic-icon-map.ts`, not imported directly by callers.
 * Same rough-sketch style/viewBox as the M1–M4 `Domain*Icon` set so they sit in the same slot.
 */

export function EngineeringIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <rect x="7" y="9" width="14" height="10" rx="2" />
      <rect x="27" y="29" width="14" height="10" rx="2" />
      <path d="M21 14h8a3 3 0 013 3v8" />
    </RoughNavIcon>
  );
}

export function RecycleIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <path d="M24 8a16 16 0 0113.5 7.4M37.5 23A16 16 0 0124 39.8M10.5 23A16 16 0 0115 10.6" />
      <path d="M34 10l5 3-2 6M38 32l-4 4-5-3M10 20l-4-5 5-4" />
    </RoughNavIcon>
  );
}

export function StackIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <rect x="10" y="10" width="28" height="7" rx="1.5" className="fill-pb-green-200" />
      <rect x="10" y="20.5" width="28" height="7" rx="1.5" />
      <rect x="10" y="31" width="28" height="7" rx="1.5" />
    </RoughNavIcon>
  );
}

export function FlowchartIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <rect x="18" y="6" width="12" height="8" rx="1.5" />
      <path d="M24 14v6l-9 8M24 20l9 8" />
      <rect x="9" y="30" width="12" height="8" rx="1.5" className="fill-pb-green-200" />
      <rect x="27" y="30" width="12" height="8" rx="1.5" />
    </RoughNavIcon>
  );
}

export function BrainIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <path d="M19 9a7 7 0 00-7 7v2a7 7 0 000 14h4a4 4 0 004-4V13a4 4 0 00-1-4z" />
      <path
        d="M29 9a7 7 0 017 7v2a7 7 0 010 14h-4a4 4 0 01-4-4V13a4 4 0 011-4z"
        className="fill-pb-green-200"
      />
    </RoughNavIcon>
  );
}

export function ChecklistIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <rect x="11" y="8" width="26" height="32" rx="2.5" />
      <path d="M17 17l2.5 2.5L23 15M17 26l2.5 2.5L23 24M28 17h6M28 26h6M17 34h17" />
    </RoughNavIcon>
  );
}

export function BlueprintIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <rect x="9" y="9" width="30" height="24" rx="1.5" className="fill-pb-green-200" />
      <path d="M9 17h30M17 17v16M27 17v16" />
      <path d="M12 38l5-5M36 38l-5-5" />
    </RoughNavIcon>
  );
}

export function CodeBracketsIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <path d="M18 13l-10 11 10 11M30 13l10 11-10 11" />
      <path d="M26 11l-4 26" />
    </RoughNavIcon>
  );
}

export function BuildIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <path
        d="M10 38l10-10 4 4-10 10zM33 11l-9 9 5 5 9-9a5 5 0 00-5-5z"
        className="fill-pb-green-200"
      />
      <path d="M20 18l6 6" />
    </RoughNavIcon>
  );
}

export function BugIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <ellipse cx="24" cy="26" rx="9" ry="11" className="fill-pb-green-200" />
      <path d="M19 17l-3-5M29 17l3-5M24 15v-5M13 23H7M41 23h-6M14 33l-5 4M34 33l5 4" />
    </RoughNavIcon>
  );
}

export function GearIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <circle cx="24" cy="24" r="7" className="fill-pb-green-200" />
      <path d="M24 10v5M24 33v5M10 24h5M33 24h5M14 14l3.5 3.5M34 34l-3.5-3.5M14 34l3.5-3.5M34 14l-3.5 3.5" />
    </RoughNavIcon>
  );
}

export function SwapArrowsIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <path d="M10 18h22l-5-5M38 30H16l5 5" />
    </RoughNavIcon>
  );
}

export function WrenchIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <path
        d="M30 10a8 8 0 00-9 11L9 33l5 5 12-12a8 8 0 0011-9l-5 5-5-1-1-5z"
        className="fill-pb-green-200"
      />
    </RoughNavIcon>
  );
}

export function RefactorIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <path d="M15 14h12a7 7 0 017 7v2M33 34H21a7 7 0 01-7-7v-2" />
      <path d="M23 10l4 4-4 4M25 38l-4-4 4-4" />
    </RoughNavIcon>
  );
}

export function OpenSourceIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <circle cx="24" cy="24" r="15" />
      <path d="M24 14a10 10 0 100 20" className="fill-pb-green-200" />
      <circle cx="24" cy="24" r="4" />
    </RoughNavIcon>
  );
}

export function DataFlowIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <circle cx="10" cy="24" r="4" />
      <circle cx="38" cy="12" r="4" className="fill-pb-green-200" />
      <circle cx="38" cy="36" r="4" />
      <path d="M14 24l20-10M14 24l20 10" />
    </RoughNavIcon>
  );
}

export function FileCabinetIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <rect x="12" y="7" width="24" height="34" rx="2" />
      <path d="M12 20h24M12 30h24M20 14h8M20 24h8M20 34h8" />
    </RoughNavIcon>
  );
}

export function ServerStackIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <rect x="9" y="9" width="30" height="9" rx="2" className="fill-pb-green-200" />
      <rect x="9" y="20" width="30" height="9" rx="2" />
      <rect x="9" y="31" width="30" height="9" rx="2" />
      <path d="M15 13.5h2M15 24.5h2M15 35.5h2" />
    </RoughNavIcon>
  );
}

export function LayersIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <path d="M24 7l16 8-16 8-16-8z" className="fill-pb-green-200" />
      <path d="M8 24l16 8 16-8M8 32l16 8 16-8" />
    </RoughNavIcon>
  );
}

export function DrawingBoardIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <path d="M8 36l16-26 16 26z" />
      <path d="M17 22h14M14 29h20" />
    </RoughNavIcon>
  );
}

export function ErDiagramIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <rect x="7" y="10" width="12" height="9" rx="1.5" className="fill-pb-green-200" />
      <rect x="29" y="10" width="12" height="9" rx="1.5" />
      <rect x="18" y="30" width="12" height="9" rx="1.5" />
      <path d="M19 14.5h10M35 19v7l-11 4M13 19v7l11 4" />
    </RoughNavIcon>
  );
}

export function SplitMergeIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <path d="M12 10v10l12 8 12-8V10M12 38V28l12-8 12 8v10" />
    </RoughNavIcon>
  );
}

export function DiskIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <circle cx="24" cy="24" r="15" className="fill-pb-green-200" />
      <circle cx="24" cy="24" r="4" />
      <path d="M24 9v6" />
    </RoughNavIcon>
  );
}

export function CheckBadgeIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <path
        d="M24 7l6 3 6.5-1 1 6.5 3 6-3 6-1 6.5-6.5-1-6 3-6-3-6.5 1-1-6.5-3-6 3-6 1-6.5 6.5 1z"
        className="fill-pb-green-200"
      />
      <path d="M18 24l5 5 9-10" />
    </RoughNavIcon>
  );
}

export function VennIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <circle cx="19" cy="24" r="12" className="fill-pb-green-200" />
      <circle cx="29" cy="24" r="12" />
    </RoughNavIcon>
  );
}

export function TerminalIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <rect x="7" y="10" width="34" height="28" rx="2.5" />
      <path d="M14 20l6 4-6 4M26 30h8" />
    </RoughNavIcon>
  );
}

export function MagnifyIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <circle cx="21" cy="21" r="11" className="fill-pb-green-200" />
      <path d="M29 29l10 10" />
    </RoughNavIcon>
  );
}

export function ClockLockIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <circle cx="21" cy="21" r="13" />
      <path d="M21 13v8l6 4" />
      <rect x="27" y="27" width="12" height="10" rx="2" className="fill-pb-green-200" />
      <path d="M30 27v-3a3 3 0 016 0v3" />
    </RoughNavIcon>
  );
}

export function RecoveryIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <path d="M36 16a13 13 0 10-1 20" className="fill-pb-green-200" />
      <path d="M30 10l6 6-6 2" />
      <path d="M24 19v6l5 3" />
    </RoughNavIcon>
  );
}

export function ChartBarIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <path d="M8 40V10M8 40h32" />
      <rect x="14" y="27" width="6" height="13" className="fill-pb-green-200" />
      <rect x="24" y="20" width="6" height="20" />
      <rect x="34" y="14" width="6" height="26" />
    </RoughNavIcon>
  );
}

export function BigDataIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <path
        d="M16 30a9 9 0 019-16 10 10 0 0119 5 8 8 0 01-2 15H16a7 7 0 010-14z"
        className="fill-pb-green-200"
      />
      <path d="M18 34v5M24 34v6M30 34v5" />
    </RoughNavIcon>
  );
}

export function CpuDiskIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <rect x="15" y="15" width="18" height="18" rx="2" className="fill-pb-green-200" />
      <rect x="20" y="20" width="8" height="8" />
      <path d="M24 8v6M24 34v6M8 24h6M34 24h6M12 12l4 4M32 32l4 4M12 36l4-4M32 16l4-4" />
    </RoughNavIcon>
  );
}

export function NetworkIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <circle cx="24" cy="10" r="4" className="fill-pb-green-200" />
      <circle cx="10" cy="36" r="4" />
      <circle cx="38" cy="36" r="4" />
      <path d="M24 14v12M24 26l-12 8M24 26l12 8" />
    </RoughNavIcon>
  );
}

export function LockKeyIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <rect x="11" y="21" width="26" height="19" rx="4" className="fill-pb-green-200" />
      <path d="M17 21v-5a7 7 0 0114 0v5" />
      <circle cx="24" cy="29" r="2.5" />
      <path d="M24 31.5V35" />
    </RoughNavIcon>
  );
}

export function ShieldAlertIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <path d="M24 7l14 5v11c0 10-6 16-14 18-8-2-14-8-14-18V12z" className="fill-pb-green-200" />
      <path d="M24 17v9" />
      <circle cx="24" cy="31" r="0.6" />
    </RoughNavIcon>
  );
}

export function ChessIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <path d="M19 10h10l2 6-4 3v12h-6V19l-4-3z" className="fill-pb-green-200" />
      <path d="M14 38h20" />
    </RoughNavIcon>
  );
}

export function PaletteIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <path
        d="M24 9a16 14 0 100 28c3 0 2-3 4-3h6a6 6 0 006-6c0-11-7-19-16-19z"
        className="fill-pb-green-200"
      />
      <circle cx="16" cy="22" r="2.2" />
      <circle cx="22" cy="17" r="2.2" />
      <circle cx="30" cy="18" r="2.2" />
    </RoughNavIcon>
  );
}

export function BuildingIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <rect x="12" y="10" width="16" height="30" rx="1.5" className="fill-pb-green-200" />
      <rect x="28" y="20" width="10" height="20" rx="1.5" />
      <path d="M16 16h2M22 16h2M16 24h2M22 24h2M16 32h2M22 32h2M32 26h2M32 32h2" />
    </RoughNavIcon>
  );
}

export function ScaleIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <path d="M24 9v26M14 15h20" />
      <path d="M7 15l6 10h-12zM35 15l6 10h-12z" className="fill-pb-green-200" />
      <path d="M14 39h20" />
    </RoughNavIcon>
  );
}

/** Distinct from `BrainIcon` (used for the "AI Technologies" concept itself) — this one reads as
 *  AI applied to data (a data node radiating sparkle points), for "Data-driven AI" topics. */
export function SparkleDataIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <circle cx="19" cy="27" r="7" className="fill-pb-green-200" />
      <path d="M19 24v6M16 27h6" />
      <path d="M33 10l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" />
    </RoughNavIcon>
  );
}

/** Distinct from `WrenchIcon` (used for the hands-on "Software Maintenance" concept) — this one
 *  reads as the broader organizational/process side ("Software Management and Maintenance"). */
export function ClipboardOrganizeIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <rect x="11" y="10" width="26" height="30" rx="2.5" />
      <rect x="18" y="7" width="12" height="6" rx="1.5" className="fill-pb-green-200" />
      <path d="M17 22h8M17 29h14M17 36h14" />
      <circle cx="31" cy="22" r="1.4" />
    </RoughNavIcon>
  );
}
