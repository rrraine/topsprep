-- AlterEnum
ALTER TYPE "ItemType" ADD VALUE 'DESCRIPTION';

-- CreateTable
CREATE TABLE "description_grading_configs" (
    "id" SERIAL NOT NULL,
    "bands" JSONB NOT NULL,

    CONSTRAINT "description_grading_configs_pkey" PRIMARY KEY ("id")
);
