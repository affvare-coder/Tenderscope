// Run with: node ops/acceptance/publication-recovery-evidence-fixtures.mjs | psql -X -v ON_ERROR_STOP=1
// Pure SELECT. Any wrong or absent classification fails the query.
import {readFileSync} from 'node:fs';
const sql = readFileSync(new URL('./publication-recovery-evidence.sql', import.meta.url), 'utf8');
const report = sql.trim().replace(/;$/, '').replace('public.sync_jobs', 'fixture_jobs')
  .replace('public.sync_job_failures', 'fixture_failures');
process.stdout.write(`WITH cases(id, name, state, pages, patch, expected) AS (
  VALUES
    (1, 'complete', 'succeeded', 2, '{}'::jsonb, true),
    (2, 'missing timestamp', 'succeeded', 2, '{"publication_completed_at":null}', false),
    (3, 'bad timestamp', 'succeeded', 2, '{"publication_completed_at":"2026-02-30T00:00:00Z"}', false),
    (4, 'coverage errors', 'succeeded', 2, '{"coverage_errors":1}', false),
    (5, 'missing error count', 'succeeded', 2, '{"coverage_errors":null}', false),
    (6, 'string error count', 'succeeded', 2, '{"coverage_errors":"0"}', false),
    (7, 'order not proven', 'succeeded', 2, '{"publication_order_verified":false}', false),
    (8, 'coverage not proven', 'succeeded', 2, '{"publication_coverage_status":null}', false),
    (9, 'queued', 'queued', 2, '{}', false),
    (10, 'no completed page', 'queued', 0, '{}', false)
), fixture_jobs AS (
  SELECT id, 'publication-head:' || (current_date - id)::text AS dedupe_key,
    state, 1 AS attempts, 0 AS failure_streak, now() AS available_at, now() AS updated_at,
    '{"kind":"publication"}'::jsonb AS payload, '{"publication":{"page":3}}'::jsonb AS cursor,
    jsonb_strip_nulls(
      '{"publication_order_verified":true,"publication_coverage_status":"COMPLETE_ORDERED_WINDOW","publication_completed_at":"2026-12-05T08:00:00.000Z","coverage_errors":0}'::jsonb
      || jsonb_build_object('publication_pages', pages) || patch
    ) AS stats
  FROM cases
), fixture_failures AS (
  SELECT NULL::int AS job_id, NULL::timestamptz AS recorded_at,
    NULL::timestamptz AS retry_at, NULL::text AS error WHERE false
), actual AS (
${report}
), checks AS (
  SELECT (a.verified_ordered_window IS NOT DISTINCT FROM c.expected AND
    a.evidence_scope IS NOT DISTINCT FROM (CASE WHEN c.expected THEN 'VERIFIED_COMPLETE_ORDERED_WINDOW'
      WHEN c.pages > 0 THEN 'PROVISIONAL_PARTIAL_PROGRESS' ELSE 'SOURCE_GAP_NO_COMPLETED_PAGE' END)
  ) AS passed
  FROM cases c LEFT JOIN actual a ON a.publication_day = current_date - c.id
)
SELECT count(*) AS cases_checked, count(*) FILTER (WHERE passed) AS passed,
  1 / (bool_and(passed)::int) AS all_passed FROM checks;
`);
