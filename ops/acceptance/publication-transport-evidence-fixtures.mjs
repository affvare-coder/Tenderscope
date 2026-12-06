// Run with: node ops/acceptance/publication-transport-evidence-fixtures.mjs | psql -X -v ON_ERROR_STOP=1
import {readFileSync} from 'node:fs';

const sql = readFileSync(new URL('./publication-transport-evidence.sql', import.meta.url), 'utf8');
const report = sql.trim().replace(/;$/, '')
  .replace('net._http_response', 'fixture_responses')
  .replaceAll('statement_timestamp()', '(SELECT checked_at FROM fixture_clock)');

process.stdout.write(`WITH fixture_clock AS (
  SELECT timestamptz '2026-12-06 09:30:00+00' AS checked_at
), fixture_responses AS (
  SELECT checked_at - age AS created, status_code, content
  FROM fixture_clock CROSS JOIN (VALUES
    (interval '6 hours', 200, '{"status":"source_or_worker_failure","diagnostic":{"stage":"session_headers","page":1},"error":"fixture private error"}'),
    (interval '1 hour', 200, '{"status":"queue_slice_completed","last_status":"source_or_worker_failure","diagnostic":{"stage":"session_headers","page":2}}'),
    (interval '0', 200, '{"status":"source_or_worker_failure","diagnostic":{"stage":"listing_headers","page":"1"}}'),
    (interval '30 minutes', 200, '{"status":"source_or_worker_failure","diagnostic":{"stage":"page_commit","page":null}}'),
    (interval '6 hours 1 second', 200, '{"status":"source_or_worker_failure","diagnostic":{"stage":"listing_body","page":1}}'),
    (interval '-1 second', 200, '{"status":"source_or_worker_failure","diagnostic":{"stage":"listing_body","page":1}}'),
    (interval '1 hour', 503, '{"status":"source_or_worker_failure","diagnostic":{"stage":"listing_body","page":1}}'),
    (interval '1 hour', 200, '{"status":"queue_slice_completed","last_status":"document_processed","diagnostic":{"stage":"listing_body","page":1}}'),
    (interval '1 hour', 200, '{"status":"source_or_worker_failure","diagnostic":{"stage":"fixture_private_value","page":1}}'),
    (interval '1 hour', 200, '{"status":"source_or_worker_failure"}'),
    (interval '1 hour', 200, '{"invalid":'),
    (interval '1 hour', 200, '{"status":"source_or_worker_failure","diagnostic":{"stage":"listing_body","page":1}}' || repeat(' ', 16384))
  ) AS cases(age, status_code, content)
), actual AS (
${report}
), expected AS (
  SELECT stage, diagnostic_responses, page_one_responses, checked_at - first_age AS first_response_at,
    checked_at - last_age AS last_response_at
  FROM fixture_clock CROSS JOIN (VALUES
    ('session_headers', 2::bigint, 1::bigint, interval '6 hours', interval '1 hour'),
    ('listing_headers', 1, 0, interval '0', interval '0'),
    ('page_commit', 1, 0, interval '30 minutes', interval '30 minutes')
  ) AS counts(stage, diagnostic_responses, page_one_responses, first_age, last_age)
), differences AS (
  (SELECT * FROM actual EXCEPT ALL SELECT * FROM expected)
  UNION ALL
  (SELECT * FROM expected EXCEPT ALL SELECT * FROM actual)
)
SELECT (SELECT count(*) FROM fixture_responses) AS responses_checked,
  (SELECT count(*) FROM actual) AS matching_stages,
  1 / (count(*) = 0)::integer AS all_passed
FROM differences;
`);
