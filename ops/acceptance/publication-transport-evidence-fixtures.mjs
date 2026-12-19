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
    (interval '6 hours', 200, '{"status":"source_or_worker_failure","diagnostic":{"stage":"session_headers","page":1,"elapsed_ms":1660,"network_group":"dns"},"error":"NETWORK_ERROR: fixture private error"}'),
    (interval '1 hour', 200, '{"status":"queue_slice_completed","last_status":"source_or_worker_failure","diagnostic":{"stage":"session_headers","page":2,"elapsed_ms":8628,"http_group":"5xx","network_group":"connection"},"error":"TIMEOUT: fixture"}'),
    (interval '2 hours', 200, '{"status":"queue_slice_completed","last_status":"source_or_worker_failure","diagnostic":{"stage":"session_headers","page":2,"network_group":"tls"},"error":"NETWORK_ERROR"}'),
    (interval '0', 200, '{"status":"source_or_worker_failure","diagnostic":{"stage":"listing_headers","page":"1","elapsed_ms":"1000","http_group":"fixture private group"},"error":"RATE_LIMITED: fixture"}'),
    (interval '2 hours', 200, '{"status":"source_or_worker_failure","diagnostic":{"stage":"session_headers","page":2,"http_group":"5xx"},"error":"SOURCE_UNAVAILABLE: HTTP 503: private detail"}'),
    (interval '1 minute', 200, '{"status":"source_or_worker_failure","diagnostic":{"stage":"listing_headers","page":2,"http_group":"4xx"},"error":"RATE_LIMITED: HTTP 429: private detail"}'),
    (interval '1 minute', 200, '{"status":"source_or_worker_failure","diagnostic":{"stage":"listing_headers","page":2,"http_group":"4xx"},"error":"ACCESS_RESTRICTED: HTTP 403: private detail"}'),
    (interval '2 minutes', 200, '{"status":"source_or_worker_failure","diagnostic":{"stage":"listing_headers","page":1,"elapsed_ms":2147483648,"network_group":"unrecognized private code"},"error":"NETWORK_ERROR"}'),
    (interval '2 minutes', 200, '{"status":"source_or_worker_failure","diagnostic":{"stage":"listing_headers","page":2,"network_group":"connection"},"error":"NETWORK_ERROR"}'),
    (interval '3 minutes', 200, '{"status":"source_or_worker_failure","diagnostic":{"stage":"listing_headers","page":1,"elapsed_ms":1.5},"error":"TIMEOUT_SUFFIX: fixture"}'),
    (interval '30 minutes', 200, '{"status":"source_or_worker_failure","diagnostic":{"stage":"page_commit","page":null,"elapsed_ms":-1}}'),
    (interval '10 minutes', 200, '{"status":"source_or_worker_failure","diagnostic":{"stage":"page_commit","elapsed_ms":0,"http_group":"2xx"},"error":"RATE_LIMITED_SUFFIX: fixture"}'),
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
    checked_at - last_age AS last_response_at, network_errors, network_groups, timeouts, other_errors,
    http_groups, upstream_groups, elapsed_values, min_elapsed, max_elapsed
  FROM fixture_clock CROSS JOIN (VALUES
    ('session_headers', 4::bigint, 1::bigint, interval '6 hours', interval '1 hour',
      2::bigint, '{"dns":1,"connection":0,"tls":1,"unknown":0}'::jsonb, 1::bigint, 1::bigint, 2::bigint,
      '{"source_unavailable":1,"rate_limited":0,"access_restricted":0,"other":1}'::jsonb, 2::bigint, 1660, 8628),
    ('listing_headers', 6, 2, interval '3 minutes', interval '0',
      2, '{"dns":0,"connection":1,"tls":0,"unknown":1}', 0, 4, 2,
      '{"source_unavailable":0,"rate_limited":1,"access_restricted":1,"other":0}', 0, NULL, NULL),
    ('page_commit', 2, 0, interval '30 minutes', interval '10 minutes',
      0, '{"dns":0,"connection":0,"tls":0,"unknown":0}', 0, 2, 1,
      '{"source_unavailable":0,"rate_limited":0,"access_restricted":0,"other":1}', 1, 0, 0)
  ) AS counts(stage, diagnostic_responses, page_one_responses, first_age, last_age,
    network_errors, network_groups, timeouts, other_errors, http_groups, upstream_groups, elapsed_values, min_elapsed, max_elapsed)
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
