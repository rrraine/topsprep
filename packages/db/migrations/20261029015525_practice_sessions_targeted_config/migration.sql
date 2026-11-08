-- AlterEnum
ALTER TYPE "SessionMode" ADD VALUE 'TARGETED';

-- AlterTable
ALTER TABLE "practice_sessions" ADD COLUMN     "config" JSONB;

-- CheckConstraint: config is TARGETED-only (D4 option A's nullable-column cost, same pattern as
-- practice_sessions_topic_id_scoped/practice_sessions_mock_exam_fields_scoped) — backstops the
-- app-layer validation in ProgressSyncService.startSession.
ALTER TABLE "practice_sessions" ADD CONSTRAINT "practice_sessions_config_scoped"
  CHECK (config IS NULL OR mode = 'TARGETED');
