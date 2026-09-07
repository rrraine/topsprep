-- CheckConstraint: topicId is Study Area-only (D4 option A's nullable-column cost, same as the
-- Mock Exam fields constraint below it) — backstops the app-layer validation in
-- ProgressSyncService.startSession so a bug there can't silently persist a topicId against any
-- other mode.
ALTER TABLE "practice_sessions" ADD CONSTRAINT "practice_sessions_topic_id_scoped"
  CHECK (topic_id IS NULL OR mode = 'STUDY_AREA');
