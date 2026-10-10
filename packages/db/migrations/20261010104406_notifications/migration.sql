-- CreateEnum
CREATE TYPE "NotificationKind" AS ENUM ('WELCOME', 'DIAGNOSTIC_REMINDER', 'STUDY_REMINDER', 'MOCK_EXAM_OPEN', 'MOCK_EXAM_RESULT', 'EXAM_COUNTDOWN', 'TOPIC_GOAL_REACHED', 'WEEKLY_SUMMARY', 'NEW_PRACTICE_ITEMS', 'ITEMS_ADDED', 'STUDENTS_REGISTERED', 'MOCK_EXAM_SUBMITTED', 'REVIEW_QUEUE_PENDING', 'GRADING_FAILURES', 'MOCK_EXAM_POOL_LOW');

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "kind" "NotificationKind" NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "href" TEXT,
    "dedupe_key" TEXT NOT NULL,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL,
    "read_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "notifications_user_id_occurred_at_idx" ON "notifications"("user_id", "occurred_at");

-- CreateIndex
CREATE UNIQUE INDEX "notifications_user_id_dedupe_key_key" ON "notifications"("user_id", "dedupe_key");

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
