'use client';

import { useQuery } from '@tanstack/react-query';
import {
  AppSidebar,
  ChevronLeftIcon,
  DEFAULT_STUDENT_NAV_GROUPS,
  DownloadIcon,
} from '@topsprep/ui';
import { clearAccessToken } from '@topsprep/ui/auth-token';
import {
  clearSessionCookie,
  deriveSidebarIdentity,
  getSessionIdentity,
} from '@topsprep/ui/session';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { logout } from '../../../../../lib/auth-api';
import { useStudentProfileOverview } from '../../../../../lib/hooks/use-student-profile-overview';
import {
  fetchMockExamResult,
  type MockExamCompetencyResult,
  type MockExamResult,
} from '../../../../../lib/mock-exam-api';
import { STUDENT_NAV_ROUTES } from '../../../../constants/dashboard.constant';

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

  pdf.setFillColor(16, 61, 56);
  pdf.rect(0, 0, pageWidth, 2.5, 'F');
  pdf.setTextColor(16, 61, 56);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.text('TOPSPREP', margin, 11);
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
  pdf.setFillColor(217, 194, 126);
  pdf.circle(margin + 8, 43, 7, 'F');
  pdf.setTextColor(16, 61, 56);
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
      pdf.setFillColor(8, 127, 112);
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
  pdf.setFillColor(8, 127, 112);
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
    "Estimated from TOPSPREP's own practice items. Not an official TOPCIT score or certificate.",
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

function CompetencyRow({ result }: { result: MockExamCompetencyResult }): React.JSX.Element {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_3.5rem] items-center gap-x-4 gap-y-2 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(7rem,0.7fr)_3.5rem]">
      <span className="truncate text-sm font-medium text-[#27343a]">{result.name}</span>
      <div
        className="col-start-1 row-start-2 col-span-2 h-2 overflow-hidden rounded-full bg-[#e7eeeb] sm:col-start-2 sm:row-start-1 sm:col-span-1"
        role="meter"
        aria-label={`${result.name} score`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={result.scorePercent}
      >
        <div
          className="h-full rounded-full bg-[#087f70]"
          style={{ width: `${result.scorePercent}%` }}
        />
      </div>
      <span className="col-start-2 row-start-1 text-right text-sm font-bold tabular-nums text-[#172b2a] sm:col-start-3">
        {result.scorePercent}%
      </span>
    </div>
  );
}

export default function MockExamResultPage(): React.JSX.Element {
  const router = useRouter();
  const { attemptId } = useParams<{ attemptId: string }>();
  const sessionIdentity = getSessionIdentity();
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
  const sidebarIdentity = deriveSidebarIdentity({ firstName, lastName }, 'Student');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportError, setExportError] = useState(false);
  const resultQuery = useQuery({
    queryKey: ['mock-exam-result', attemptId],
    queryFn: () => fetchMockExamResult(attemptId),
  });

  const handleLogout = async (): Promise<void> => {
    try {
      await logout();
    } finally {
      clearAccessToken();
      clearSessionCookie();
      router.push('/');
    }
  };

  const handleNavigate = (id: string): void => {
    const route = STUDENT_NAV_ROUTES[id];
    if (route) router.push(route);
  };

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

  const result = resultQuery.data;
  const competenciesByArea = AREA_ORDER.map((area) => ({
    area,
    results: result?.competencies.filter((competency) => competency.area === area) ?? [],
  })).filter((group) => group.results.length > 0);

  return (
    <div className="flex min-h-screen w-full bg-[#f3f6f4]">
      <div className="print:hidden">
        <AppSidebar
          role="student"
          navGroups={DEFAULT_STUDENT_NAV_GROUPS}
          activeItemId="practice"
          onNavigate={handleNavigate}
          onProfileClick={() => router.push('/profile')}
          onLogoutClick={() => void handleLogout()}
          user={{ ...sidebarIdentity, subtitle: '' }}
        />
      </div>

      <main className="mock-exam-result-page min-w-0 flex-1 px-4 pb-10 pt-20 sm:px-7 lg:px-10 lg:pt-9 print:p-0">
        <div className="mx-auto max-w-5xl">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
            <button
              type="button"
              onClick={() => router.push('/practice')}
              className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[#3d5552] hover:text-[#087f70]"
            >
              <ChevronLeftIcon className="size-4" />
              Practice area
            </button>
            <button
              type="button"
              onClick={() => void handleExportPdf()}
              disabled={!result || isExportingPdf}
              aria-busy={isExportingPdf}
              className="inline-flex min-h-10 items-center gap-2 rounded-md bg-[#087f70] px-4 text-sm font-semibold text-white transition hover:bg-[#06685d] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <DownloadIcon className="size-4" />
              {isExportingPdf ? 'Generating PDF...' : 'Export PDF'}
            </button>
          </div>

          {exportError ? (
            <p className="mb-4 text-sm font-medium text-[#a12b22]" role="alert">
              PDF export failed. Please try again.
            </p>
          ) : null}

          {resultQuery.isPending ? (
            <div
              className="rounded-md border border-[#d9e2de] bg-white p-8 text-sm text-[#596a66]"
              aria-live="polite"
            >
              Loading your result…
            </div>
          ) : resultQuery.isError ? (
            <div
              className="rounded-md border border-[#efd0ce] bg-white p-8 text-sm text-[#a12b22]"
              role="alert"
            >
              We couldn&apos;t load this result. Check your connection and try again.
              <button
                type="button"
                onClick={() => void resultQuery.refetch()}
                className="ml-3 font-bold underline underline-offset-2"
              >
                Retry
              </button>
            </div>
          ) : !result ? (
            <div className="rounded-md border border-[#d9e2de] bg-white p-8">
              <h1 className="font-heading text-xl font-bold text-[#172b2a]">Result unavailable</h1>
              <p className="mt-2 text-sm text-[#596a66]">
                We couldn&apos;t find a result for this attempt. Take a Mock Exam to generate a new
                report.
              </p>
              <button
                type="button"
                onClick={() => router.push('/practice/mock-exam')}
                className="mt-5 rounded-md bg-[#087f70] px-4 py-2.5 text-sm font-semibold text-white"
              >
                Return to Mock Exam
              </button>
            </div>
          ) : (
            <article className="mock-exam-report overflow-hidden border border-[#cfdad5] bg-white shadow-[0_18px_55px_-35px_rgba(20,45,39,0.4)] print:border-0 print:shadow-none">
              <header className="relative overflow-hidden bg-[#103d38] px-6 py-7 text-white sm:px-10 sm:py-9">
                <div
                  className="absolute -right-10 -top-16 size-56 rounded-full border border-white/10"
                  aria-hidden="true"
                />
                <div
                  className="absolute -right-1 top-5 size-36 rounded-full border border-[#e2bd67]/35"
                  aria-hidden="true"
                />
                <div className="relative flex flex-wrap items-start justify-between gap-6">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#d9c27e]">
                      TOPSPREP · Practice record
                    </p>
                    <h1 className="mt-3 font-heading text-2xl font-bold sm:text-3xl">
                      Mock Exam Result
                    </h1>
                    <p className="mt-1 text-sm text-white/75">{result.title}</p>
                  </div>
                  <div className="relative border border-white/25 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[#f0d98f]">
                    Practice estimate
                  </div>
                </div>
                <div className="relative mt-7 grid gap-4 border-t border-white/15 pt-4 text-xs text-white/70 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#d9c27e] text-sm font-bold text-[#103d38]"
                      aria-hidden="true"
                    >
                      {takerDetails.initials}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#d9c27e]">
                        Result for
                      </p>
                      <p className="truncate text-sm font-bold text-white">{takerDetails.name}</p>
                      <p className="break-words text-[11px] text-white/70">
                        {[takerDetails.email, takerDetails.program, takerDetails.university]
                          .filter(Boolean)
                          .join(' · ') || 'Profile details unavailable'}
                      </p>
                    </div>
                  </div>
                  <span>Submitted {formatDate(result.submittedAt)}</span>
                </div>
              </header>

              <div className="grid gap-7 px-6 py-7 sm:px-10 sm:py-9 lg:grid-cols-[0.85fr_1.15fr] print:grid-cols-[0.85fr_1.15fr] print:gap-6 print:px-8 print:py-7">
                <section aria-labelledby="overall-result-heading">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#75837f]">
                    Overall practice score
                  </p>
                  <h2
                    id="overall-result-heading"
                    className="mt-2 flex items-baseline gap-2 text-[#103d38]"
                  >
                    <span className="font-heading text-6xl font-bold tabular-nums">
                      {result.projectedScore}
                    </span>
                    <span className="text-xl font-semibold">/ 1000</span>
                  </h2>
                  <div className="mt-4 inline-flex items-center gap-2 border-l-[3px] border-[#d3ad50] bg-[#faf7eb] px-3 py-2">
                    <span className="size-2 rounded-full bg-[#d3ad50]" aria-hidden="true" />
                    <span className="text-sm font-semibold text-[#4d4734]">
                      Readiness estimate: {result.readinessLabel}
                    </span>
                  </div>
                  <p className="mt-4 max-w-md text-sm leading-6 text-[#5f706b]">
                    {result.narrative}
                  </p>
                  {result.ungradedCount > 0 ? (
                    <p className="mt-2 max-w-md text-xs leading-5 text-[#75837f]">
                      {result.ungradedCount} answer{result.ungradedCount === 1 ? '' : 's'}{' '}
                      couldn&apos;t be graded automatically and{' '}
                      {result.ungradedCount === 1 ? 'was' : 'were'} left out of this score.
                    </p>
                  ) : null}

                  <dl className="mt-7 grid grid-cols-3 divide-x divide-[#dce5e1] border-y border-[#dce5e1] py-4">
                    <div className="pr-3">
                      <dt className="text-xs text-[#75837f]">Answered</dt>
                      <dd className="mt-1 font-heading text-lg font-bold text-[#172b2a]">
                        {result.answeredCount}
                        <span className="text-sm font-medium text-[#75837f]">
                          /{result.totalCount}
                        </span>
                      </dd>
                    </div>
                    <div className="px-3">
                      <dt className="text-xs text-[#75837f]">Unanswered</dt>
                      <dd className="mt-1 font-heading text-lg font-bold text-[#172b2a]">
                        {result.totalCount - result.answeredCount}
                      </dd>
                    </div>
                    <div className="pl-3">
                      <dt className="text-xs text-[#75837f]">Time used</dt>
                      <dd className="mt-1 font-heading text-lg font-bold text-[#172b2a]">
                        {formatElapsed(result.elapsedSeconds)}
                      </dd>
                    </div>
                  </dl>
                </section>

                <section aria-labelledby="competency-heading">
                  <div className="flex items-end justify-between gap-3 border-b-2 border-[#103d38] pb-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#75837f]">
                        Personal breakdown
                      </p>
                      <h2
                        id="competency-heading"
                        className="mt-1 font-heading text-lg font-bold text-[#172b2a]"
                      >
                        Competency areas
                      </h2>
                    </div>
                    <span className="text-xs text-[#75837f]">Score / 100</span>
                  </div>

                  <div className="divide-y divide-[#e5ebe8]">
                    {competenciesByArea.map((group) => (
                      <div key={group.area} className="py-2">
                        <h3 className="py-2 text-xs font-bold uppercase tracking-[0.1em] text-[#087f70]">
                          {group.area}
                        </h3>
                        {group.results.map((competency) => (
                          <CompetencyRow key={competency.name} result={competency} />
                        ))}
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              <footer className="flex flex-col gap-2 border-t border-[#dce5e1] bg-[#f6f8f6] px-6 py-4 text-[11px] leading-5 text-[#657570] sm:flex-row sm:items-center sm:justify-between sm:px-10 print:px-8">
                <p>
                  Estimated from TOPSPREP&apos;s own practice items. This is not an official TOPCIT
                  score or certificate.
                </p>
                <p>Generated by TOPSPREP · {new Date(result.submittedAt).getFullYear()}</p>
              </footer>
            </article>
          )}
        </div>
      </main>
    </div>
  );
}
