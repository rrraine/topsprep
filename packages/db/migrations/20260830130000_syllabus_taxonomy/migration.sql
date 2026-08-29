-- CreateTable
CREATE TABLE "competency_domains" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "display_order" SMALLINT NOT NULL,

    CONSTRAINT "competency_domains_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "syllabus_topics" (
    "id" UUID NOT NULL,
    "domain_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "reference_url" TEXT NOT NULL,
    "display_order" SMALLINT NOT NULL,

    CONSTRAINT "syllabus_topics_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "competency_domains_code_key" ON "competency_domains"("code");

-- CreateIndex
CREATE UNIQUE INDEX "syllabus_topics_code_key" ON "syllabus_topics"("code");

-- AddForeignKey
ALTER TABLE "syllabus_topics" ADD CONSTRAINT "syllabus_topics_domain_id_fkey" FOREIGN KEY ("domain_id") REFERENCES "competency_domains"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
