// Usage: node archive-receipt.fixture.mjs | psql -X -v ON_ERROR_STOP=1
// Runs the full, read-only audit against synthetic receipt and object metadata.
import {readFileSync} from 'node:fs';

const report = readFileSync(new URL('./classify-retired-document-jobs.sql', import.meta.url), 'utf8')
  .trim().replace(/;$/, '')
  .replace(/(?:public|tenderscope_private|storage)\./g, 'fixture_');

process.stdout.write(`WITH cases(id, receipt, verified, job_member, object_exists, object_size, valid_key, sibling_state, sibling_kind) AS (
 VALUES
 ('valid', true, true, true, true, '100'::jsonb, true, NULL::text, NULL::text),
 ('size mismatch', true, true, true, true, '101', true, NULL, NULL),
 ('invalid size', true, true, true, true, '"100"', true, NULL, NULL),
 ('missing object', true, true, true, false, NULL, true, NULL, NULL),
 ('missing receipt', false, true, true, true, '100', true, NULL, NULL),
 ('unverified', true, false, true, true, '100', true, NULL, NULL),
 ('not in receipt', true, true, false, true, '100', true, NULL, NULL),
 ('key mismatch', true, true, true, true, '100', false, NULL, NULL),
 ('another document queued', true, true, true, true, '100', true, 'queued', 'document'),
 ('another document running', true, true, true, true, '100', true, 'running', 'document'),
 ('another document finished', true, true, true, true, '100', true, 'succeeded', 'document'),
 ('unrelated job queued', true, true, true, true, '100', true, 'queued', 'expiry_check')
), archive_cases AS (
 SELECT *, lpad(row_number() OVER (ORDER BY id)::text, 64, 'a') AS sha256 FROM cases
), keyed_cases AS (
 SELECT *, 'jobs/' || CASE WHEN valid_key THEN sha256 ELSE repeat('x',64) END || '.json.gz' AS object_key
 FROM archive_cases
), fixture_sync_jobs AS (
 SELECT id, 1 AS run_id, 'succeeded' AS state, NULL::text AS last_error,
   now()-interval '30 days' AS updated_at,
   jsonb_build_object('kind','document','__archived',object_key,'row',jsonb_build_object('bid_number',id)) AS payload
 FROM keyed_cases
 UNION ALL
 SELECT 'sibling ' || id, 2, sibling_state, NULL, now(),
   jsonb_build_object('kind',sibling_kind,'row',jsonb_build_object('bid_number',id))
 FROM keyed_cases WHERE sibling_state IS NOT NULL
), fixture_sync_runs(id, status) AS (VALUES (1,'running')),
fixture_sync_job_dependencies AS (SELECT id AS job_id FROM cases WHERE false),
fixture_sync_job_failures AS (SELECT id AS job_id FROM cases WHERE false),
fixture_cold_archives AS (
 SELECT object_key, ARRAY[CASE WHEN job_member THEN id ELSE 'another job' END] AS ids,
   'jobs' AS scope, CASE WHEN verified THEN now() END AS verified_at, sha256, 100::bigint AS compressed_bytes
 FROM keyed_cases WHERE receipt
), fixture_objects AS (
 SELECT 'tenderscope-cold-archive' AS bucket_id, object_key AS name,
   jsonb_build_object('size',object_size) AS metadata
 FROM keyed_cases WHERE object_exists
), fixture_buckets(id, public) AS (VALUES ('tenderscope-cold-archive',false)),
fixture_public_buckets(id, public) AS (VALUES ('tenderscope-cold-archive',true)),
fixture_retired_bids AS (
 SELECT id AS bid_number, id AS tender_id, now()-interval '30 days' AS deadline,
   now()-interval '20 days' AS retired_at FROM cases
), fixture_sync_candidates AS (
 SELECT id AS bid_number, now()-interval '30 days' AS observed_at,
   '{"status":"excluded"}'::jsonb AS classification,
   jsonb_build_object('closes_at', now()-interval '30 days') AS row_data FROM cases
), fixture_tenders AS (SELECT bid_number FROM fixture_retired_bids WHERE false),
fixture_member_saved_bids AS (SELECT bid_number,tender_id FROM fixture_retired_bids WHERE false),
private_bucket AS (
${report}
), public_bucket AS (
${report.replace('JOIN fixture_buckets', 'JOIN fixture_public_buckets')}
), checks AS (
 SELECT (SELECT jobs FROM private_bucket WHERE class='excluded_at_or_before_retirement') = 3 AS passed
 UNION ALL
 SELECT (SELECT jobs FROM private_bucket WHERE class='archive_receipt_missing_or_inconsistent') = 7
 UNION ALL
 SELECT (SELECT jobs FROM private_bucket WHERE class='retired_bid_has_active_document_job') = 2
 UNION ALL
 SELECT (SELECT jobs FROM public_bucket WHERE class='archive_receipt_missing_or_inconsistent') = 12
)
SELECT count(*) AS cases_checked, count(*) FILTER (WHERE passed) AS passed,
  1 / (bool_and(passed IS TRUE)::int) AS all_passed FROM checks;
`);
