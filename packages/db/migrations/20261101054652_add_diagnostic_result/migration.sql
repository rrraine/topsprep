-- CreateTable
CREATE TABLE "diagnostic_results" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "question_set_version" INTEGER NOT NULL,
    "form" TEXT NOT NULL,
    "responses" JSONB NOT NULL,
    "domain_scores" JSONB NOT NULL,
    "total_earned" INTEGER NOT NULL,
    "total_possible" INTEGER NOT NULL,
    "submitted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "diagnostic_results_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "diagnostic_results_user_id_key" ON "diagnostic_results"("user_id");

-- AddForeignKey
ALTER TABLE "diagnostic_results" ADD CONSTRAINT "diagnostic_results_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
