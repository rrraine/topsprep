-- CreateEnum
CREATE TYPE "SessionMode" AS ENUM ('DIAGNOSTIC', 'STUDY_AREA', 'ZEN', 'MOCK_EXAM');

-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('IN_PROGRESS', 'SUBMITTED', 'ABANDONED');

-- CreateTable
CREATE TABLE "practice_sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "mode" "SessionMode" NOT NULL,
    "topic_id" UUID,
    "status" "SessionStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "time_limit_seconds" INTEGER,
    "score_percent" DECIMAL(5,2),
    "started_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(3),

    CONSTRAINT "practice_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "practice_sessions_user_id_completed_at_idx" ON "practice_sessions"("user_id", "completed_at");

-- AddForeignKey
ALTER TABLE "practice_sessions" ADD CONSTRAINT "practice_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "practice_sessions" ADD CONSTRAINT "practice_sessions_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "syllabus_topics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CheckConstraint: completedAt is the Study Streak computation's only input — a row can't be
-- "completed" while still IN_PROGRESS.
ALTER TABLE "practice_sessions" ADD CONSTRAINT "practice_sessions_completed_at_requires_final_status"
  CHECK (completed_at IS NULL OR status <> 'IN_PROGRESS');

-- CheckConstraint: timeLimitSeconds/scorePercent are Mock Exam-only columns (D4 option A's
-- nullable-column cost) and must stay empty for every other mode.
ALTER TABLE "practice_sessions" ADD CONSTRAINT "practice_sessions_mock_exam_fields_scoped"
  CHECK ((time_limit_seconds IS NULL AND score_percent IS NULL) OR mode = 'MOCK_EXAM');
