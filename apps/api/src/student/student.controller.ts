import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type {
  CodeExecutionResult,
  DiagnosticBaselineResult,
  ExplanationResult,
  KnowledgeMapOverview,
  LibraryOverview,
  PracticeAreaOverview,
  SessionResult,
  SessionResultItemDetail,
  StudyProfileRadar,
  MockExamAttempt,
  MockExamEligibility,
  MockExamHistoryOverview,
  MockExamResult,
  StartMockExamResult,
  SubmitMockExamResult,
  MockExamRunResult,
  NotificationsOverview,
  NextPracticeItemsResult,
  PracticeResponseResult,
  PracticeSessionSummary,
  StudentDashboardOverview,
  StudentNotificationPreferences,
  StudentPracticeItem,
  StudentProfileOverview,
  StudyPlanOverview,
} from '@topsprep/types';
import { AiCallThrottleGuard } from '../ai-gateway/index.js';
import {
  CurrentUser,
  JwtAuthGuard,
  Roles,
  RolesGuard,
  type AuthenticatedUser,
} from '../auth/index.js';
import { MockExamService } from '../mock-exam/index.js';
import {
  FlagMockExamItemDto,
  SaveMockExamAnswerDto,
  StartMockExamDto,
} from './dto/mock-exam.dto.js';
import { StartPracticeSessionDto } from './dto/start-practice-session.dto.js';
import { SubmitDiagnosticResponsesDto } from './dto/submit-diagnostic-responses.dto.js';
import { NextPracticeItemsDto } from './dto/next-practice-items.dto.js';
import { RevealPracticeItemDto } from './dto/reveal-practice-item.dto.js';
import { SubmitPracticeResponseDto } from './dto/submit-practice-response.dto.js';
import { SubmitProblemReportDto } from './dto/submit-problem-report.dto.js';
import { ExplainItemDto } from './dto/explain-item.dto.js';
import { RunCodeDto } from './dto/run-code.dto.js';
import { UpdateExamGoalDto } from './dto/update-exam-goal.dto.js';
import { UpdateNotificationPreferencesDto } from './dto/update-notification-preferences.dto.js';
import { RunCodeThrottleGuard } from './guards/run-code-throttle.guard.js';
import { StudentNotificationsService } from './student-notifications.service.js';
import { StudentService } from './student.service.js';

@ApiBearerAuth()
@Controller('student')
export class StudentController {
  constructor(
    private readonly studentService: StudentService,
    private readonly mockExamService: MockExamService,
    private readonly studentNotifications: StudentNotificationsService,
  ) {}

  @ApiOperation({
    summary: 'Student module status',
    description: 'Public health check for the Student module.',
    security: [],
  })
  @Get('status')
  getStatus(): ReturnType<StudentService['getModuleStatus']> {
    return this.studentService.getModuleStatus();
  }

  // In-app notifications (header bell). Reading the overview also refreshes them from the
  // student's current data — at most once a minute — so the bell's polling keeps them current.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({
    summary: 'List notifications',
    description:
      "Returns `NotificationsOverview`. Also refreshes the student's notifications from their data, at most once a minute.",
  })
  @Get('notifications/overview')
  getNotificationsOverview(@CurrentUser() user: AuthenticatedUser): Promise<NotificationsOverview> {
    return this.studentNotifications.getOverview(user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({ summary: 'Mark all notifications as read' })
  @Post('notifications/read-all')
  @HttpCode(HttpStatus.NO_CONTENT)
  markAllNotificationsRead(@CurrentUser() user: AuthenticatedUser): Promise<void> {
    return this.studentNotifications.markAllRead(user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({ summary: 'Mark one notification as read' })
  @Patch('notifications/:id/read')
  @HttpCode(HttpStatus.NO_CONTENT)
  markNotificationRead(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.studentNotifications.markRead(user.id, id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({
    summary: 'Get notification settings',
    description: 'Returns `StudentNotificationPreferences`.',
  })
  @Get('notifications/preferences')
  getNotificationPreferences(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<StudentNotificationPreferences> {
    return this.studentNotifications.getPreferences(user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({
    summary: 'Save notification settings',
    description:
      'Replaces every setting (no partial update). Returns `StudentNotificationPreferences`.',
  })
  @Put('notifications/preferences')
  updateNotificationPreferences(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateNotificationPreferencesDto,
  ): Promise<StudentNotificationPreferences> {
    return this.studentNotifications.updatePreferences(user.id, dto);
  }

  // Account Settings' "Report a problem" (S14) — store-only, no triage workflow (SupportService).
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({
    summary: 'Report a problem',
    description: "Stored only; there's no triage workflow.",
  })
  @Post('report-problem')
  @HttpCode(HttpStatus.NO_CONTENT)
  submitProblemReport(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SubmitProblemReportDto,
  ): Promise<void> {
    return this.studentService.submitProblemReport(user.id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({
    summary: 'Dashboard overview',
    description: 'Returns `StudentDashboardOverview`.',
  })
  @Get('dashboard/overview')
  getDashboardOverview(@CurrentUser() user: AuthenticatedUser): Promise<StudentDashboardOverview> {
    return this.studentService.getDashboardOverview(user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({ summary: 'Profile overview', description: 'Returns `StudentProfileOverview`.' })
  @Get('profile/overview')
  getProfileOverview(@CurrentUser() user: AuthenticatedUser): Promise<StudentProfileOverview> {
    return this.studentService.getProfileOverview(user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({
    summary: 'Library overview',
    description:
      "The syllabus tree (domain → section → subtopic → questions) with the student's own results. Returns `LibraryOverview`.",
  })
  @Get('library')
  getLibraryOverview(@CurrentUser() user: AuthenticatedUser): Promise<LibraryOverview> {
    return this.studentService.getLibraryOverview(user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({
    summary: 'Set exam date and goal level',
    description:
      'Both fields are optional. `targetExamDate: null` means "haven\'t decided"; leaving it out keeps the current value.',
  })
  @Patch('profile/exam-goal')
  @HttpCode(HttpStatus.NO_CONTENT)
  updateExamGoal(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateExamGoalDto,
  ): Promise<void> {
    return this.studentService.updateExamGoal(user.id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({
    summary: 'Start a practice session',
    description:
      '`topicId` is for `STUDY_AREA` only and `config` for `TARGETED` only. Returns `{ id, startedAt }`.',
  })
  @Post('practice/sessions')
  startPracticeSession(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: StartPracticeSessionDto,
  ): Promise<{ id: string; startedAt: Date }> {
    return this.studentService.startPracticeSession(user.id, dto.mode, dto.topicId, dto.config);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({ summary: 'Complete a practice session' })
  @Post('practice/sessions/:id/complete')
  @HttpCode(HttpStatus.NO_CONTENT)
  completePracticeSession(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) sessionId: string,
  ): Promise<void> {
    return this.studentService.completePracticeSession(user.id, sessionId);
  }

  // A stratified MCQ sample for the Diagnostic Placement Assessment — session-agnostic (every
  // call draws a fresh sample), so it's a plain GET, not scoped under a session id.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({
    summary: 'Draw diagnostic items',
    description:
      'A fresh, stratified MCQ sample on every call, with answer keys stripped. Returns `StudentPracticeItem[]`.',
  })
  @Get('practice/diagnostic-items')
  getDiagnosticItems(): Promise<StudentPracticeItem[]> {
    return this.studentService.getDiagnosticItems();
  }

  // The Initial Knowledge Graph Calculation (SRS UC-2.1): submitting a Diagnostic Placement
  // Assessment's answers computes and persists the per-topic mastery baseline that seeds the
  // Knowledge Map/Study Roadmap. This *is* the diagnostic session's completion — no separate
  // `.../complete` call for this mode. Each response's correctness is resolved server-side
  // against the Content Bank's real answer key.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({
    summary: 'Submit diagnostic answers',
    description:
      'Grades the answers server-side, stores the per-topic mastery baseline and completes the diagnostic session. Returns `DiagnosticBaselineResult`.',
  })
  @Post('practice/sessions/:id/diagnostic-responses')
  @HttpCode(HttpStatus.OK)
  submitDiagnosticResponses(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) sessionId: string,
    @Body() dto: SubmitDiagnosticResponsesDto,
  ): Promise<DiagnosticBaselineResult> {
    return this.studentService.submitDiagnosticResponses(user.id, sessionId, dto.responses);
  }

  // The AI-Guided Study Roadmap (SRS UC-4.1) — the shape `apps/student/lib/study-plan-api.ts`
  // already expects. Ranking is deterministic and DB-only, so this stays inside the ≤500ms p95
  // target; the AI reason line is served from cache and generated in the background.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({ summary: 'Study plan (roadmap)', description: 'Returns `StudyPlanOverview`.' })
  @Get('study-plan/overview')
  getStudyPlanOverview(@CurrentUser() user: AuthenticatedUser): Promise<StudyPlanOverview> {
    return this.studentService.getStudyPlanOverview(user.id);
  }

  // Session header + resume state (title, "Session N", already-answered items).
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({
    summary: 'Session header and resume state',
    description: 'Returns `PracticeSessionSummary`.',
  })
  @Get('practice/sessions/:id')
  getPracticeSession(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) sessionId: string,
  ): Promise<PracticeSessionSummary> {
    return this.studentService.getPracticeSession(user.id, sessionId);
  }

  // Results page (Study Area/Zen/Targeted only — Mock Exam has its own result route).
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({
    summary: 'Session results',
    description: 'Study Area, Zen and Targeted sessions only. Returns `SessionResult`.',
  })
  @Get('practice/sessions/:id/results')
  getSessionResults(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) sessionId: string,
  ): Promise<SessionResult> {
    return this.studentService.getSessionResults(user.id, sessionId);
  }

  // The Results page's read-only question view (Standards §6.18) — one question, in the live
  // session's own shape, so the client re-reveals it with the same functions a live session uses.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({
    summary: 'One question from the results',
    description:
      "`index` is the item's position in the session. Returns `SessionResultItemDetail`.",
  })
  @Get('practice/sessions/:id/results/:index')
  getSessionResultItemDetail(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) sessionId: string,
    @Param('index', ParseIntPipe) index: number,
  ): Promise<SessionResultItemDetail> {
    return this.studentService.getSessionResultItemDetail(user.id, sessionId, index);
  }

  // Adaptive item routing (progress-sync/): the next items for a Study Area/Zen session,
  // answer keys stripped. POST rather than GET only because the served-id exclusion list can be
  // long; it doesn't change server state.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({
    summary: 'Next adaptive items',
    description:
      "Picks the next items for a Study Area or Zen session, answer keys stripped. POST only because `servedItemIds` can be long; it doesn't change anything. Returns `NextPracticeItemsResult`.",
  })
  @Post('practice/sessions/:id/next-items')
  @HttpCode(HttpStatus.OK)
  getNextPracticeItems(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) sessionId: string,
    @Body() dto: NextPracticeItemsDto,
  ): Promise<NextPracticeItemsResult> {
    return this.studentService.getNextPracticeItems(
      user.id,
      sessionId,
      dto.count,
      dto.servedItemIds ?? [],
    );
  }

  // Reveal-as-miss: peeking at an answer before answering records a miss, then reveals it.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({
    summary: 'Reveal an answer',
    description: 'Records a miss, then reveals the answer. Returns `PracticeResponseResult`.',
  })
  @Post('practice/sessions/:id/reveal')
  @HttpCode(HttpStatus.OK)
  revealPracticeItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) sessionId: string,
    @Body() dto: RevealPracticeItemDto,
  ): Promise<PracticeResponseResult> {
    return this.studentService.revealPracticeItem(user.id, sessionId, dto.itemId);
  }

  // --- Progress views (SRS UC-4.2/4.3) — the student's own history only (design rule #1). ---

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({
    summary: 'Knowledge Map',
    description:
      "The student's own mastery per domain, section and topic. Returns `KnowledgeMapOverview`.",
  })
  @Get('progress/knowledge-map')
  getKnowledgeMap(@CurrentUser() user: AuthenticatedUser): Promise<KnowledgeMapOverview> {
    return this.studentService.getKnowledgeMap(user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({
    summary: 'Study Profile Radar',
    description:
      "Current mastery vs. the student's own baseline and last week. Returns `StudyProfileRadar`.",
  })
  @Get('progress/radar')
  getStudyProfileRadar(@CurrentUser() user: AuthenticatedUser): Promise<StudyProfileRadar> {
    return this.studentService.getStudyProfileRadar(user.id);
  }

  // Practice page: recent completed sessions + the Zen "Recommended" tag.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({
    summary: 'Practice page overview',
    description:
      'Recent sessions and whether Zen Mode is recommended. Returns `PracticeAreaOverview`.',
  })
  @Get('practice/overview')
  getPracticeAreaOverview(@CurrentUser() user: AuthenticatedUser): Promise<PracticeAreaOverview> {
    return this.studentService.getPracticeAreaOverview(user.id);
  }

  // --- Mock Exam (SRS UC-3.3) — one attempt per calendar week, official TOPCIT structure. No
  // route here returns correctness before submission (design rule #5). ---

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({
    summary: 'Mock Exam eligibility',
    description:
      "Whether this week's attempt is available, in progress or used. Returns `MockExamEligibility`.",
  })
  @Get('mock-exam/eligibility')
  getMockExamEligibility(@CurrentUser() user: AuthenticatedUser): Promise<MockExamEligibility> {
    return this.mockExamService.getEligibility(user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({
    summary: 'Start or resume the Mock Exam',
    description:
      '`confirmed` must be `true`. One attempt per Mon–Sun week (Asia/Manila). Returns `StartMockExamResult`.',
  })
  @Post('mock-exam/attempts')
  startMockExam(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: StartMockExamDto,
  ): Promise<StartMockExamResult> {
    return this.mockExamService.startAttempt(user.id, dto.confirmed);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({
    summary: 'Get a Mock Exam attempt',
    description:
      'Questions, saved answers and flags. Never includes correctness. Returns `MockExamAttempt`.',
  })
  @Get('mock-exam/attempts/:id')
  getMockExamAttempt(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) attemptId: string,
  ): Promise<MockExamAttempt> {
    return this.mockExamService.getAttempt(user.id, attemptId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({ summary: 'Autosave an answer' })
  @Put('mock-exam/attempts/:id/answers/:itemId')
  @HttpCode(HttpStatus.NO_CONTENT)
  saveMockExamAnswer(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) attemptId: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() dto: SaveMockExamAnswerDto,
  ): Promise<void> {
    return this.mockExamService.saveAnswer(user.id, attemptId, itemId, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({ summary: 'Flag or unflag a question' })
  @Put('mock-exam/attempts/:id/flags/:itemId')
  @HttpCode(HttpStatus.NO_CONTENT)
  flagMockExamItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) attemptId: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() dto: FlagMockExamItemDto,
  ): Promise<void> {
    return this.mockExamService.setFlag(user.id, attemptId, itemId, dto.flagged);
  }

  // Grading can make many AI/Judge0 calls — slow by nature, excluded from the 500ms target.
  @Throttle({ default: { limit: 5, ttl: 300_000 } })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({
    summary: 'Submit the Mock Exam',
    description:
      'Grades the attempt (can be slow: AI and Judge0 calls). Returns `SubmitMockExamResult`. Rate limit: 5 per 5 min per IP.',
  })
  @Post('mock-exam/attempts/:id/submit')
  @HttpCode(HttpStatus.OK)
  submitMockExam(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) attemptId: string,
  ): Promise<SubmitMockExamResult> {
    return this.mockExamService.submitAttempt(user.id, attemptId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({
    summary: 'Mock Exam result',
    description: 'Available after submission. Returns `MockExamResult`.',
  })
  @Get('mock-exam/attempts/:id/result')
  getMockExamResult(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) attemptId: string,
  ): Promise<MockExamResult> {
    return this.mockExamService.getResult(user.id, attemptId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({ summary: 'Mock Exam history', description: 'Returns `MockExamHistoryOverview`.' })
  @Get('mock-exam/history')
  getMockExamHistory(@CurrentUser() user: AuthenticatedUser): Promise<MockExamHistoryOverview> {
    return this.mockExamService.getHistory(user.id);
  }

  // One published item with every answer key stripped (StudentPracticeItem).
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({
    summary: 'Get one practice item',
    description: 'Answer keys stripped. Returns `StudentPracticeItem`.',
  })
  @Get('practice/items/:id')
  getPracticeItem(@Param('id', ParseUUIDPipe) itemId: string): Promise<StudentPracticeItem> {
    return this.studentService.getPracticeItem(itemId);
  }

  // Study Area/Zen answer submission — server-graded (never client-reported correctness), then
  // recorded and folded into the topic's mastery estimate. Per-IP limit here sized for a student
  // answering MCQs back-to-back; the per-account AI budget is charged in StudentService, and only
  // for item types that can actually call the AI (AiCallThrottleGuard can't see the item type).
  @Throttle({ default: { limit: 120, ttl: 300_000 } })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @ApiOperation({
    summary: 'Submit an answer',
    description:
      "Graded on the server, then folded into the topic's mastery estimate. `answer` is a `PracticeItemAnswer` matching the item's type. Returns `PracticeResponseResult`. Rate limit: 120 per 5 min per IP.",
  })
  @Post('practice/sessions/:id/responses')
  @HttpCode(HttpStatus.OK)
  submitPracticeResponse(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) sessionId: string,
    @Body() dto: SubmitPracticeResponseDto,
  ): Promise<PracticeResponseResult> {
    return this.studentService.submitPracticeResponse(user.id, sessionId, dto.itemId, dto.answer);
  }

  // Demo/stepping-stone for the Execution Service (Judge0). Runs arbitrary source against
  // client-supplied test cases and returns pass/fail per case. The real coding-item submission
  // flow will take an item id and load its hidden test cases from the Content Bank instead of
  // trusting the client — see docs/instructions/CODE-EXECUTION-JUDGE0.md.
  // RunCodeThrottleGuard must run after JwtAuthGuard (it reads request.user.id) — see its doc
  // comment for the per-account cooldown + sustained-window rationale.
  //
  // `dto.context === 'mock-exam'` returns a verdict-free `MockExamRunResult` instead (design
  // rule #5) — the redaction happens in `StudentService`, before the response is serialised.
  @UseGuards(JwtAuthGuard, RolesGuard, RunCodeThrottleGuard)
  @Roles('STUDENT')
  @ApiOperation({
    summary: 'Run code against test cases',
    description:
      'Demo endpoint: runs client-supplied code and test cases on Judge0. Returns `CodeExecutionResult`, or a verdict-free `MockExamRunResult` when `context` is `mock-exam`. Per-account cooldown applies.',
  })
  @Post('practice/run-code')
  @HttpCode(HttpStatus.OK)
  runCode(@Body() dto: RunCodeDto): Promise<CodeExecutionResult | MockExamRunResult> {
    const { context, ...request } = dto;
    return context === 'mock-exam'
      ? this.studentService.runCode(request, 'mock-exam')
      : this.studentService.runCode(request);
  }

  // Demo/stepping-stone for the AI Gateway (SP1-86) — same caveat as runCode: the item's
  // question/correct-answer text is client-supplied for now rather than loaded from the Content
  // Bank by itemId (blocked on Content Bank having real seeded items rather than frontend-only
  // placeholders — see docs/API-ENDPOINTS.md). Never blocks/throws on an AI failure — see
  // AiGatewayService.explainItem.
  //
  // Tighter per-IP throttle than the app-wide default, plus the per-account dimension
  // (AiCallThrottleGuard) — each call is a real, billed Gemini request, not just an auth check
  // away from abuse (same two-dimension rationale as /auth/register and /auth/login).
  @Throttle({ default: { limit: 30, ttl: 300_000 } })
  @UseGuards(JwtAuthGuard, RolesGuard, AiCallThrottleGuard)
  @Roles('STUDENT')
  @ApiOperation({
    summary: 'AI explanation of an answer',
    description:
      'Demo endpoint: the question text is client-supplied for now. Never fails on an AI error. Returns `ExplanationResult`. Rate limit: 30 per 5 min per IP, plus a per-account limit.',
  })
  @Post('practice/explain-item')
  @HttpCode(HttpStatus.OK)
  explainItem(@Body() dto: ExplainItemDto): Promise<ExplanationResult> {
    return this.studentService.explainItem(dto);
  }
}
