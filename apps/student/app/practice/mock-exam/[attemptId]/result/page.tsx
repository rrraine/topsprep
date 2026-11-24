'use client';

import { useQuery } from '@tanstack/react-query';
import { TOPCIT_LEVEL_SCORE_FLOORS, topcitLevelForScore } from '@topsprep/types';
import {
  DownloadIcon,
  PbButton,
  PbPageLoader,
  PbScoreRing,
  PbLevelMeter,
  PebbleMinimalTopBar,
  useSessionIdentity,
  WarningIcon,
} from '@topsprep/ui';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useStudentProfileOverview } from '../../../../../lib/hooks/use-student-profile-overview';
import {
  fetchMockExamResult,
  type MockExamCompetencyResult,
  type MockExamResult,
} from '../../../../../lib/mock-exam-api';

const AREA_ORDER: MockExamCompetencyResult['area'][] = [
  'Technology',
  'Business & Strategy',
  'Integration',
];

function formatElapsed(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes} min`;
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('en', {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(new Date(value));
}

interface MockExamTakerDetails {
  name: string;
  initials: string;
  email: string | null;
  program: string | null;
  university: string | null;
}

async function downloadResultPdf(
  result: MockExamResult,
  taker: MockExamTakerDetails,
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 14;
  const tableWidth = pageWidth - margin * 2;
  const areaWidth = 40;
  const competencyWidth = 100;
  const scoreWidth = 35;
  const rateWidth = 28;
  const bandWidth = tableWidth - areaWidth - competencyWidth - scoreWidth - rateWidth;
  const tableX = [
    margin,
    margin + areaWidth,
    margin + areaWidth + competencyWidth,
    margin + areaWidth + competencyWidth + scoreWidth,
    margin + areaWidth + competencyWidth + scoreWidth + rateWidth,
    pageWidth - margin,
  ];
  const groups = competenciesByAreaForPdf(result);
  const rowCount = groups.reduce((count, group) => count + group.results.length, 0);
  const headerY = 82;
  const headerHeight = 9;
  const rowHeight = 8.5;
  const bodyY = headerY + headerHeight;
  const totalY = bodyY + rowCount * rowHeight;
  const totalHeight = 10;
  const footerY = Math.max(totalY + totalHeight + 4, pageHeight - 17);

  pdf.setFillColor(53, 53, 53);
  pdf.rect(0, 0, pageWidth, 2.5, 'F');
  pdf.setTextColor(53, 53, 53);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.text('Pebble', margin, 11);
  pdf.setTextColor(117, 131, 127);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.5);
  pdf.text('MOCK EXAM PERFORMANCE RECORD', margin + 23, 11);
  pdf.setTextColor(23, 43, 42);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(18);
  pdf.text('Mock Exam Result', margin, 21);
  pdf.setTextColor(95, 112, 107);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.text(result.title, margin, 27);
  pdf.setTextColor(166, 125, 35);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7);
  pdf.text('PRACTICE ESTIMATE', pageWidth - margin, 11, { align: 'right' });

  pdf.setDrawColor(205, 216, 211);
  pdf.setLineWidth(0.3);
  pdf.line(margin, 32, pageWidth - margin, 32);

  const takerExtraDetails =
    [taker.email, taker.program, taker.university].filter(Boolean).join('  |  ') ||
    'Profile details unavailable';
  pdf.setFillColor(210, 233, 217);
  pdf.circle(margin + 8, 43, 7, 'F');
  pdf.setTextColor(53, 53, 53);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  pdf.text(taker.initials, margin + 8, 43, { align: 'center', baseline: 'middle' });
  pdf.setTextColor(23, 43, 42);
  pdf.setFontSize(11);
  pdf.text(taker.name, margin + 19, 41);
  pdf.setTextColor(95, 112, 107);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.5);
  pdf.text(pdf.splitTextToSize(takerExtraDetails, 155), margin + 19, 47);
  pdf.setTextColor(117, 131, 127);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7);
  pdf.text('DATE TAKEN', pageWidth - margin, 39, { align: 'right' });
  pdf.setTextColor(16, 61, 56);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.text(formatDate(result.submittedAt), pageWidth - margin, 46, { align: 'right' });

  pdf.setDrawColor(205, 216, 211);
  pdf.line(margin, 54, pageWidth - margin, 54);
  const summaryColumns = [margin, margin + 69, margin + 145, margin + 204];
  pdf.setTextColor(117, 131, 127);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(6.5);
  pdf.text('OVERALL SCORE', summaryColumns[0], 61);
  pdf.text('READINESS ESTIMATE', summaryColumns[1], 61);
  pdf.text('ITEMS ANSWERED', summaryColumns[2], 61);
  pdf.text('TIME USED', summaryColumns[3], 61);
  pdf.setTextColor(23, 43, 42);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(13);
  pdf.text(`${result.projectedScore} / 1000`, summaryColumns[0], 70);
  pdf.setFontSize(9);
  pdf.text(result.readinessLabel, summaryColumns[1], 70);
  pdf.text(`${result.answeredCount} / ${result.totalCount}`, summaryColumns[2], 70);
  pdf.text(formatElapsed(result.elapsedSeconds), summaryColumns[3], 70);

  pdf.setFillColor(240, 244, 242);
  pdf.rect(margin, headerY, tableWidth, headerHeight, 'F');
  pdf.setDrawColor(171, 187, 180);
  pdf.setLineWidth(0.25);
  pdf.rect(margin, headerY, tableWidth, headerHeight, 'S');
  for (const x of tableX.slice(1, -1)) {
    pdf.line(x, headerY, x, totalY + totalHeight);
  }
  pdf.setTextColor(47, 67, 61);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7);
  pdf.text('AREA', tableX[0] + areaWidth / 2, headerY + 5.8, { align: 'center' });
  pdf.text('COMPETENCY', tableX[1] + 4, headerY + 5.8);
  pdf.text('SCORE / 100', tableX[2] + scoreWidth / 2, headerY + 5.8, { align: 'center' });
  pdf.text('RATE', tableX[3] + rateWidth / 2, headerY + 5.8, { align: 'center' });
  pdf.text('SCORE BAR', tableX[4] + bandWidth / 2, headerY + 5.8, { align: 'center' });

  let rowIndex = 0;
  for (const group of groups) {
    const groupStartY = bodyY + rowIndex * rowHeight;
    const groupHeight = group.results.length * rowHeight;
    pdf.setFillColor(246, 248, 247);
    pdf.setDrawColor(205, 216, 211);
    pdf.rect(tableX[0], groupStartY, areaWidth, groupHeight, 'FD');
    pdf.setTextColor(47, 67, 61);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    const areaLines = pdf.splitTextToSize(group.area, areaWidth - 6);
    const areaLineHeight = 3.2;
    const firstAreaLineY =
      groupStartY + groupHeight / 2 - ((areaLines.length - 1) * areaLineHeight) / 2 + 1.2;
    areaLines.forEach((line: string, lineIndex: number) => {
      pdf.text(line, tableX[0] + areaWidth / 2, firstAreaLineY + lineIndex * areaLineHeight, {
        align: 'center',
      });
    });

    for (const competency of group.results) {
      const y = bodyY + rowIndex * rowHeight;
      pdf.setDrawColor(205, 216, 211);
      pdf.line(tableX[1], y + rowHeight, pageWidth - margin, y + rowHeight);
      pdf.setTextColor(39, 52, 58);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.text(competency.name, tableX[1] + 4, y + 5.6);
      pdf.setFont('helvetica', 'bold');
      pdf.text(`${competency.scorePercent} / 100`, tableX[2] + scoreWidth / 2, y + 5.6, {
        align: 'center',
      });
      pdf.text(`${competency.scorePercent}%`, tableX[3] + rateWidth / 2, y + 5.6, {
        align: 'center',
      });
      const barX = tableX[4] + 5;
      const barWidth = bandWidth - 10;
      pdf.setFillColor(229, 236, 232);
      pdf.rect(barX, y + 3.1, barWidth, 2.2, 'F');
      pdf.setFillColor(53, 53, 53);
      pdf.rect(barX, y + 3.1, (barWidth * competency.scorePercent) / 100, 2.2, 'F');
      rowIndex += 1;
    }
  }

  pdf.setFillColor(232, 239, 236);
  pdf.rect(margin, totalY, tableWidth, totalHeight, 'F');
  pdf.setDrawColor(171, 187, 180);
  pdf.rect(margin, totalY, tableWidth, totalHeight, 'S');
  pdf.setTextColor(23, 43, 42);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.text('TOTAL', tableX[0] + areaWidth / 2, totalY + 6.2, { align: 'center' });
  pdf.text('All competency areas', tableX[1] + 4, totalY + 6.2);
  pdf.text(`${result.scorePercent} / 100`, tableX[2] + scoreWidth / 2, totalY + 6.2, {
    align: 'center',
  });
  pdf.text(`${result.scorePercent}%`, tableX[3] + rateWidth / 2, totalY + 6.2, { align: 'center' });
  const totalBarX = tableX[4] + 5;
  const totalBarWidth = bandWidth - 10;
  pdf.setFillColor(214, 224, 219);
  pdf.rect(totalBarX, totalY + 3.9, totalBarWidth, 2.2, 'F');
  pdf.setFillColor(53, 53, 53);
  pdf.rect(totalBarX, totalY + 3.9, (totalBarWidth * result.scorePercent) / 100, 2.2, 'F');
  pdf.setDrawColor(171, 187, 180);
  for (const x of tableX.slice(1, -1)) {
    pdf.line(x, totalY, x, totalY + totalHeight);
  }

  pdf.setDrawColor(205, 216, 211);
  pdf.line(margin, footerY, pageWidth - margin, footerY);
  pdf.setTextColor(101, 117, 112);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(6.5);
  pdf.setFont('helvetica', 'normal');
  pdf.text(
    "Estimated from Pebble's own practice items. Not an official TOPCIT score or certificate.",
    margin,
    footerY + 5,
  );
  pdf.text(
    `Generated ${new Date(result.submittedAt).getFullYear()}`,
    pageWidth - margin,
    footerY + 5,
    {
      align: 'right',
    },
  );

  const submittedDate = new Date(result.submittedAt);
  const takenDate = [
    submittedDate.getFullYear(),
    String(submittedDate.getMonth() + 1).padStart(2, '0'),
    String(submittedDate.getDate()).padStart(2, '0'),
  ].join('-');
  pdf.save(`topsprep-mock-exam-${takenDate}.pdf`);
}

function competenciesByAreaForPdf(result: MockExamResult): {
  area: MockExamCompetencyResult['area'];
  results: MockExamCompetencyResult[];
}[] {
  return AREA_ORDER.map((area) => ({
    area,
    results: result.competencies.filter((competency) => competency.area === area),
  })).filter((group) => group.results.length > 0);
}

/**
 * @description One competency row in the "This session" card — same visual pattern as the shared
 * Session Results page's `DomainDeltaRow`, but without an up/down delta: a Mock Exam competency
 * score is a single percentage, not a before/after mastery change.
 */
function CompetencyRow({ result }: { result: MockExamCompetencyResult }): React.JSX.Element {
  return (
    <div className="flex items-center gap-3 py-2">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-pb-green-100 text-[11px] font-bold text-pb-green-700">
        {result.scorePercent}%
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-bold text-pb-ink">{result.name}</p>
        <p className="text-[12px] text-pb-muted">Score {result.scorePercent}%</p>
      </div>
      <div
        className="h-2 w-24 shrink-0 overflow-hidden rounded-full bg-pb-surface-3"
        role="meter"
        aria-label={`${result.name} score`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={result.scorePercent}
      >
        <div
          className="h-full rounded-full bg-pb-green-500"
          style={{ width: `${result.scorePercent}%` }}
        />
      </div>
    </div>
  );
}

function ResultPageShell({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="flex min-h-screen w-full flex-col bg-pb-surface">
      <PebbleMinimalTopBar label="Mock Exam" />
      <div
        className="mx-auto flex w-full max-w-[820px] flex-col gap-4 px-6 pt-6 pb-10"
        style={{
          backgroundImage: 'radial-gradient(rgba(53,53,53,0.1) 1.2px, transparent 1.7px)',
          backgroundSize: '26px 26px',
          backgroundPosition: '13px 13px',
        }}
      >
        {children}
      </div>
    </div>
  );
}

export default function MockExamResultPage(): React.JSX.Element {
  const router = useRouter();
  const { attemptId } = useParams<{ attemptId: string }>();
  const sessionIdentity = useSessionIdentity();
  const { data: profile } = useStudentProfileOverview();
  const firstName = profile.identity.firstName || sessionIdentity?.firstName || null;
  const lastName = profile.identity.lastName || sessionIdentity?.lastName || null;
  const takerName = [firstName, lastName].filter(Boolean).join(' ') || 'Student';
  const takerDetails: MockExamTakerDetails = {
    name: takerName,
    initials: [firstName?.[0], lastName?.[0]].filter(Boolean).join('').toUpperCase() || 'S',
    email: profile.identity.email || sessionIdentity?.email || null,
    program: profile.program,
    university: profile.university,
  };
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportError, setExportError] = useState(false);
  const resultQuery = useQuery({
    queryKey: ['mock-exam-result', attemptId],
    queryFn: () => fetchMockExamResult(attemptId),
  });

  const result = resultQuery.data;

  const handleExportPdf = async (): Promise<void> => {
    if (!result || isExportingPdf) return;
    setIsExportingPdf(true);
    setExportError(false);
    try {
      await downloadResultPdf(result, takerDetails);
    } catch {
      setExportError(true);
    } finally {
      setIsExportingPdf(false);
    }
  };

  if (resultQuery.isPending) {
    return (
      <ResultPageShell>
        <PbPageLoader label="Loading your result…" />
      </ResultPageShell>
    );
  }

  if (resultQuery.isError) {
    return (
      <ResultPageShell>
        <div className="flex flex-col items-center gap-3 py-16 text-center" role="alert">
          <p className="text-[15px] font-bold text-pb-ink">
            We couldn&apos;t load this result. Check your connection and try again.
          </p>
          <PbButton variant="secondary" onClick={() => void resultQuery.refetch()}>
            Retry
          </PbButton>
        </div>
      </ResultPageShell>
    );
  }

  if (!result) {
    return (
      <ResultPageShell>
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <p className="text-[15px] font-bold text-pb-ink">Result unavailable</p>
          <p className="max-w-sm text-[13px] text-pb-muted">
            We couldn&apos;t find a result for this attempt. Take a Mock Exam to generate a new
            report.
          </p>
          <PbButton variant="primary" onClick={() => router.push('/practice/mock-exam')}>
            Return to Mock Exam
          </PbButton>
        </div>
      </ResultPageShell>
    );
  }

  const competenciesByArea = AREA_ORDER.map((area) => ({
    area,
    results: result.competencies.filter((competency) => competency.area === area),
  })).filter((group) => group.results.length > 0);

  const unansweredCount = result.totalCount - result.answeredCount;
  const currentLevel = topcitLevelForScore(result.projectedScore);
  const nextLevelFloor = TOPCIT_LEVEL_SCORE_FLOORS[currentLevel];
  const pointsToNextLevel =
    nextLevelFloor !== undefined ? nextLevelFloor - result.projectedScore : null;

  return (
    <ResultPageShell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[12px] text-pb-muted">
          {takerDetails.name}
          {takerDetails.program ? ` · ${takerDetails.program}` : ''} · Submitted{' '}
          {formatDate(result.submittedAt)}
        </p>
        <div className="flex items-center gap-3">
          {exportError ? (
            <span className="text-[12px] font-semibold text-pb-red-700" role="alert">
              PDF export failed.
            </span>
          ) : null}
          <PbButton
            variant="secondary"
            size="sm"
            onClick={() => void handleExportPdf()}
            disabled={isExportingPdf}
            busy={isExportingPdf}
            iconLeft={<DownloadIcon className="size-4" />}
          >
            Export PDF
          </PbButton>
        </div>
      </div>

      {/* Hero card */}
      <div className="flex items-center gap-6 rounded-[24px] border border-pb-border bg-pb-surface p-7">
        <PbScoreRing
          fraction={result.projectedScore / 1000}
          value={`${result.projectedScore}`}
          caption="score"
          ariaLabel={`Score ${result.projectedScore} out of 1000`}
        />

        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          <h1 className="text-[22px] font-bold tracking-[-0.02em] text-pb-ink">
            {result.title} complete!
          </h1>
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full bg-pb-green-100 px-2.5 py-1 text-[11px] font-semibold text-pb-green-700">
              {result.answeredCount} answered
            </span>
            {unansweredCount > 0 ? (
              <span className="rounded-full bg-pb-red-50 px-2.5 py-1 text-[11px] font-semibold text-pb-red-700">
                {unansweredCount} unanswered
              </span>
            ) : null}
          </div>
          {result.ungradedCount > 0 ? (
            <p className="flex items-center gap-1.5 text-[12px] text-pb-amber-700">
              <WarningIcon className="size-3.5 shrink-0 text-pb-amber-700" />
              {result.ungradedCount} answer{result.ungradedCount === 1 ? '' : 's'} couldn&apos;t be
              graded automatically and {result.ungradedCount === 1 ? 'was' : 'were'} left out of
              this score, which reflects only the answers that could be graded. The grading service
              was busy or unreachable when your exam was marked.
            </p>
          ) : null}
          <div className="mt-1.5 flex items-center gap-4">
            <PbButton size="md" onClick={() => router.push('/dashboard')}>
              Return to dashboard
            </PbButton>
            <PbButton
              size="md"
              variant="green"
              onClick={() => router.push(`/sessions/${attemptId}/results`)}
            >
              Review answers
            </PbButton>
            <span className="text-[13px] text-pb-muted">
              {formatElapsed(result.elapsedSeconds)} used
            </span>
          </div>
        </div>
      </div>

      {/* This session card */}
      <div className="rounded-[20px] border border-pb-border bg-pb-surface p-7">
        <h2 className="text-[17px] font-bold tracking-[-0.01em] text-pb-ink">
          Your Estimated TOPCIT Score
        </h2>

        <div className="mt-3">
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-[48px] leading-[0.95] font-bold tracking-[-0.02em] text-pb-ink tabular-nums">
              {result.projectedScore}
            </span>
            <span className="text-[16px] font-semibold text-pb-muted">/ 1000</span>
          </div>
          <div className="mt-1 flex items-start justify-between gap-3">
            <p className="text-[13px] font-semibold text-pb-green-700">{result.readinessLabel}</p>
            <PbButton variant="green" size="sm" onClick={() => router.push('/progress')}>
              View in Progress →
            </PbButton>
          </div>

          <div className="mt-5 flex items-baseline justify-between">
            <p className="text-[11px] font-bold tracking-[0.16em] text-pb-muted uppercase">
              Level progress
            </p>
            <p className="text-[12px] font-semibold text-pb-ink">
              {pointsToNextLevel !== null
                ? `${pointsToNextLevel} pts to Level ${currentLevel + 1}`
                : result.readinessLabel}
            </p>
          </div>
          <PbLevelMeter
            className="mt-2"
            score={result.projectedScore}
            rangeLow={result.rangeLow}
            rangeHigh={result.rangeHigh}
            goalLevel={profile.examGoal.goalCompetencyLevel}
          />
        </div>

        <div className="my-4 border-t border-pb-divider" />

        <div className="flex flex-col divide-y divide-pb-divider">
          {competenciesByArea.map((group) => (
            <div key={group.area} className="py-2">
              <h3 className="py-2 text-[11px] font-bold tracking-[0.08em] text-pb-green-700 uppercase">
                {group.area}
              </h3>
              <div className="flex flex-col divide-y divide-pb-divider">
                {group.results.map((competency) => (
                  <CompetencyRow key={competency.name} result={competency} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </ResultPageShell>
  );
}
