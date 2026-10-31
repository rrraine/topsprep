-- Removes `CompetencyDomain` (the old Technology/Business-Strategy axis) — `Domain` is the
-- topmost syllabus level now, and its `id` becomes a plain autoincrement int (only 4 rows, ever;
-- nothing outside this chain references one). Zen Mode's two-tier routing now runs its domain
-- tier over these 4 rows directly instead of the removed axis's 2 (see item-routing.util.ts).
--
-- The whole taxonomy chain is truncated and reseeded via `pnpm --filter @topsprep/db seed`
-- afterwards, rather than migrating existing rows across the id type change — nothing with real
-- data (practice_items/practice_sessions/mastery_estimates/item_drafts, all empty) depends on
-- these rows yet, and the seed script deterministically rebuilds the exact same taxonomy from
-- syllabus-taxonomy.json.

TRUNCATE TABLE "subtopics", "topics", "subsections", "sections", "domains" CASCADE;

ALTER TABLE "domains" DROP CONSTRAINT "domains_competency_domain_id_fkey";
DROP TABLE "competency_domains";

-- Drop sections' FK to domains(id) before dropping domains_pkey — the FK's backing index
-- depends on it.
ALTER TABLE "sections" DROP CONSTRAINT "sections_domain_id_fkey";
ALTER TABLE "sections" DROP COLUMN "domain_id";

ALTER TABLE "domains" DROP CONSTRAINT "domains_pkey";
ALTER TABLE "domains" DROP COLUMN "id";
ALTER TABLE "domains" DROP COLUMN "competency_domain_id";
ALTER TABLE "domains" DROP COLUMN "display_order";
ALTER TABLE "domains" ADD COLUMN "id" SERIAL PRIMARY KEY;

ALTER TABLE "sections" ADD COLUMN "domain_id" INTEGER NOT NULL;
ALTER TABLE "sections" ADD CONSTRAINT "sections_domain_id_fkey" FOREIGN KEY ("domain_id") REFERENCES "domains"("id") ON UPDATE CASCADE ON DELETE RESTRICT;
