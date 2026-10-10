-- CreateTable
CREATE TABLE "mock_exam_items" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "item_id" UUID NOT NULL,
    "position" SMALLINT NOT NULL,
    "subject_code" TEXT NOT NULL,
    "answer" JSONB,
    "flagged" BOOLEAN NOT NULL DEFAULT false,
    "saved_at" TIMESTAMPTZ(3),

    CONSTRAINT "mock_exam_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mock_exam_reports" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "readiness_estimate" SMALLINT NOT NULL,
    "projected_score" SMALLINT NOT NULL,
    "per_domain_breakdown" JSONB NOT NULL,
    "answered_count" SMALLINT NOT NULL,
    "total_count" SMALLINT NOT NULL,
    "ungraded_count" SMALLINT NOT NULL DEFAULT 0,
    "narrative" TEXT NOT NULL,
    "model" TEXT,
    "generated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mock_exam_reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "mock_exam_items_session_id_position_key" ON "mock_exam_items"("session_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "mock_exam_items_session_id_item_id_key" ON "mock_exam_items"("session_id", "item_id");

-- CreateIndex
CREATE UNIQUE INDEX "mock_exam_reports_session_id_key" ON "mock_exam_reports"("session_id");

-- CreateIndex
CREATE INDEX "practice_sessions_user_id_mode_started_at_idx" ON "practice_sessions"("user_id", "mode", "started_at");

-- AddForeignKey
ALTER TABLE "mock_exam_items" ADD CONSTRAINT "mock_exam_items_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "practice_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mock_exam_items" ADD CONSTRAINT "mock_exam_items_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "practice_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mock_exam_reports" ADD CONSTRAINT "mock_exam_reports_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "practice_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CheckConstraint: same hand-added discipline as practice_items.difficulty — the readiness level
-- is TOPCIT's 1–5 scale and the projected score its 0–1000 scale (DATA-MODEL.md A3).
ALTER TABLE "mock_exam_reports" ADD CONSTRAINT "mock_exam_reports_readiness_level_range"
  CHECK (readiness_estimate BETWEEN 1 AND 5);
ALTER TABLE "mock_exam_reports" ADD CONSTRAINT "mock_exam_reports_projected_score_range"
  CHECK (projected_score BETWEEN 0 AND 1000);
