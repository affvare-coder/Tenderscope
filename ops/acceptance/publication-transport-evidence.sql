-- Recent retained responses matching the publication worker diagnostic format.
-- Counts describe this sample only. Response retention and omitted diagnostics
-- limit the sample. Queue progress and ordered coverage come from the job report.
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
    body #> '{diagnostic,page}' = '1'::jsonb AS page_one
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
  max(created) AS last_response_at
FROM publication_failures
WHERE stage IN (
  'session_headers', 'session_body', 'session_parse',
  'listing_headers', 'listing_body', 'listing_parse', 'listing', 'page_commit'
)
GROUP BY stage
ORDER BY stage;
