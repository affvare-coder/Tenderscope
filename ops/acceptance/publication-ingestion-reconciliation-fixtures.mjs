// Run with: node ops/acceptance/publication-ingestion-reconciliation-fixtures.mjs | psql -X -v ON_ERROR_STOP=1
import {readFileSync} from 'node:fs';
const report = readFileSync(new URL('./publication-ingestion-reconciliation.sql', import.meta.url), 'utf8')
  .trim().replace(/;$/, '').replaceAll('statement_timestamp()', "timestamptz '2026-12-20 09:00Z'")
  .replace('public.sync_candidates', 'fixture_candidates').replace('public.tenders', 'fixture_tenders');
process.stdout.write(`WITH candidates(id, pub, official, included) AS (VALUES
 ('B/1','2026-12-18T18:30:00Z','true','true'),
 ('B/2','2026-12-19T00:00:00Z','true','true'),
 ('B/3','2026-12-19T01:00:00Z','true','false'),
 ('B/4','2026-12-19T01:00:00Z','true','null'),
 ('B/5','2026-12-20T08:30:00Z','false','true'),
 ('R/6','2026-12-20T08:30:00Z','true','true'),
 ('B/7','2026-12-20T10:00:00Z','true','true'),
 ('B/8','bad-date','true','true'),
 ('B/9','2026-12-20T08:30:00','true','true'),
 ('B/10','2026-12-18T18:29:59Z','true','true'),
 ('B/11','2026-12-18T16:00:00Z','true','true')
), fixture_candidates AS (
 SELECT 'GEM/2026/'||id AS bid_number,
   jsonb_build_object('published_at',pub,'official_listing_verified',official::jsonb) AS row_data,
   jsonb_build_object('included',included::jsonb) AS classification,
   timestamptz '2026-12-20 08:00Z' AS observed_at
 FROM candidates
), fixture_tenders(id,bid_number,published_at) AS (VALUES
 (1,'GEM/2026/B/1',timestamptz '2026-12-18 18:30:00Z'),
 (2,'GEM/2026/B/2',timestamptz '2026-12-19 00:00:00Z'),
 (10,'GEM/2026/B/10',timestamptz '2026-12-18 18:29:58Z')
), actual AS (
${report}
), expected(publication_date,official_staged,excluded,unclassified,included,included_missing_from_db,stored_publication_mismatch,checkpoint) AS (VALUES
 (date '2026-12-20',0,0,0,0,0,0,'NO_ORDINARY_LISTING_EVIDENCE'),
 (date '2026-12-19',4,1,1,2,0,0,'CHECK_CLASSIFICATION'),
 (date '2026-12-18',2,0,0,2,1,1,'CHECK_DOWNSTREAM')
), checks AS (
 SELECT a.publication_date IS NOT NULL AND e.publication_date IS NOT NULL
   AND a.invalid_or_future_dates_in_sample = 3
   AND ROW(a.official_staged,a.excluded,a.unclassified,a.included,a.included_missing_from_db,a.stored_publication_mismatch,a.checkpoint)
     IS NOT DISTINCT FROM ROW(e.official_staged,e.excluded,e.unclassified,e.included,e.included_missing_from_db,e.stored_publication_mismatch,e.checkpoint) AS passed
 FROM actual a FULL OUTER JOIN expected e USING (publication_date)
)
SELECT count(*) AS cases_checked, count(*) FILTER (WHERE passed) AS passed,
  1 / (bool_and(passed)::int) AS all_passed FROM checks;`);
