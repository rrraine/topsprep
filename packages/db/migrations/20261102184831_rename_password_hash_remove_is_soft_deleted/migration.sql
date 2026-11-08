/*
  Warnings:

  - You are about to drop the column `is_soft_deleted` on the `users` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "users" DROP COLUMN "is_soft_deleted";
