-- Recent retained responses matching the publication worker diagnostic format.
-- Counts describe this sample only. Response retention and omitted diagnostics
-- limit the sample. Queue progress and ordered coverage come from the job report.
-- Elapsed time is for the invocation, not a measurement of one request stage.
WITH recent_responses AS MATERIALIZED (
  SELECT
    created,
    CASE WHEN pg_input_is_valid(content, 'jsonb') THEN content::jsonb END AS body
  FROM net._http_response
  WHERE created >= statement_timestamp() - interval '6 hours'
    AND created <= statement_timestamp()
    AND status_code = 200
    AND octet_length(content) <= 16384
), publication_failures AS (
  SELECT created, body #>> '{diagnostic,stage}' AS stage,
    body #> '{diagnostic,page}' = '1'::jsonb AS page_one,
    split_part(body ->> 'error', ':', 1) AS error_code,
    coalesce(body #>> '{diagnostic,network_group}', 'unknown') AS network_group,
    body #>> '{diagnostic,http_group}' IN ('1xx', '2xx', '3xx', '4xx', '5xx') AS has_http_group,
    CASE WHEN jsonb_typeof(body #> '{diagnostic,elapsed_ms}') = 'number'
      AND body #>> '{diagnostic,elapsed_ms}' ~ '^[0-9]+$'
      AND pg_input_is_valid(body #>> '{diagnostic,elapsed_ms}', 'integer')
      THEN (body #>> '{diagnostic,elapsed_ms}')::integer
    END AS invocation_elapsed_ms
  FROM recent_responses
  WHERE body ->> 'status' = 'source_or_worker_failure'
    OR (body ->> 'status' = 'queue_slice_completed'
      AND body ->> 'last_status' = 'source_or_worker_failure')
)
SELECT
  stage,
  count(*) AS diagnostic_responses,
  count(*) FILTER (WHERE page_one) AS page_one_responses,
  min(created) AS first_response_at,
  max(created) AS last_response_at,
  count(*) FILTER (WHERE error_code = 'NETWORK_ERROR') AS network_error_responses,
  jsonb_build_object(
    'dns', count(*) FILTER (WHERE error_code = 'NETWORK_ERROR' AND network_group = 'dns'),
    'connection', count(*) FILTER (WHERE error_code = 'NETWORK_ERROR' AND network_group = 'connection'),
    'tls', count(*) FILTER (WHERE error_code = 'NETWORK_ERROR' AND network_group = 'tls'),
    'unknown', count(*) FILTER (WHERE error_code = 'NETWORK_ERROR' AND network_group NOT IN ('dns', 'connection', 'tls'))
  ) AS network_error_groups,
  count(*) FILTER (WHERE error_code = 'TIMEOUT') AS timeout_responses,
  count(*) FILTER (WHERE error_code IS NULL OR error_code NOT IN ('NETWORK_ERROR', 'TIMEOUT')) AS other_error_responses,
  count(*) FILTER (WHERE has_http_group) AS responses_with_http_status_group,
  jsonb_build_object(
    'source_unavailable', count(*) FILTER (WHERE has_http_group AND error_code = 'SOURCE_UNAVAILABLE'),
    'rate_limited', count(*) FILTER (WHERE has_http_group AND error_code = 'RATE_LIMITED'),
    'access_restricted', count(*) FILTER (WHERE has_http_group AND error_code = 'ACCESS_RESTRICTED'),
    'other', count(*) FILTER (WHERE has_http_group AND coalesce(error_code, '') NOT IN
      ('SOURCE_UNAVAILABLE', 'RATE_LIMITED', 'ACCESS_RESTRICTED'))
  ) AS upstream_http_error_groups,
  count(invocation_elapsed_ms) AS responses_with_elapsed_time,
  min(invocation_elapsed_ms) AS min_invocation_elapsed_ms,
  max(invocation_elapsed_ms) AS max_invocation_elapsed_ms
FROM publication_failures
WHERE stage IN (
  'session_headers', 'session_body', 'session_parse',
  'listing_headers', 'listing_body', 'listing_parse', 'listing', 'page_commit'
)
GROUP BY stage
ORDER BY stage;
