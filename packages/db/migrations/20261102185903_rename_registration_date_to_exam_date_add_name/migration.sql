/*
  Warnings:

  - You are about to drop the `registration_dates` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "users" DROP CONSTRAINT "users_target_exam_date_fkey";

-- DropTable
DROP TABLE "registration_dates";

-- CreateTable
CREATE TABLE "exam_dates" (
    "date" DATE NOT NULL,
    "name" TEXT NOT NULL,
    "is_open" BOOLEAN NOT NULL DEFAULT false,
    "is_over" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "exam_dates_pkey" PRIMARY KEY ("date")
);

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_target_exam_date_fkey" FOREIGN KEY ("target_exam_date") REFERENCES "exam_dates"("date") ON DELETE SET NULL ON UPDATE CASCADE;
