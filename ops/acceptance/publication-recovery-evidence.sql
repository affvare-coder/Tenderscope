-- Read-only publication recovery evidence. This deliberately reports only the
-- bounded publication cursor fields needed to distinguish progress from full
-- ordered-window coverage. It never returns payloads, sessions or full cursors.
WITH publication_jobs AS (
  SELECT
    j.id,
    j.dedupe_key,
    substring(j.dedupe_key FROM '^publication-head:(\\d{4}-\\d{2}-\\d{2})$')::date AS publication_day,
    j.state,
    j.attempts,
    j.failure_streak,
    j.available_at,
    j.updated_at,
    NULLIF(j.cursor #>> '{publication,page}', '')::integer AS next_page,
    COALESCE(NULLIF(j.stats ->> 'publication_pages', '')::integer, 0) AS completed_pages,
    COALESCE(NULLIF(j.stats ->> 'records_scanned', '')::integer, 0) AS records_scanned,
    COALESCE((j.stats ->> 'publication_order_verified')::boolean, false) AS order_preserved,
    j.stats ->> 'publication_coverage_status' AS coverage_status
  FROM public.sync_jobs j
  WHERE j.payload ->> 'kind' = 'publication'
    AND j.dedupe_key ~ '^publication-head:\\d{4}-\\d{2}-\\d{2}$'
), latest_failure AS (
  SELECT DISTINCT ON (f.job_id)
    f.job_id,
    f.recorded_at,
    f.retry_at,
    CASE
      WHEN f.error LIKE 'NETWORK_ERROR:%' THEN 'OFFICIAL_SOURCE_NETWORK_ERROR'
      WHEN f.error LIKE 'SOURCE_UNAVAILABLE:%' THEN 'OFFICIAL_SOURCE_UNAVAILABLE'
      WHEN f.error LIKE 'CSRF_MISSING:%' THEN 'OFFICIAL_SOURCE_SESSION_REJECTED'
      WHEN f.error = 'lease_expired' THEN 'WORKER_LEASE_EXPIRED'
      ELSE 'OTHER_RECORDED_FAILURE'
    END AS source_gap_reason
  FROM public.sync_job_failures f
  ORDER BY f.job_id, f.recorded_at DESC
)
SELECT
  j.publication_day,
  j.state AS queue_state,
  j.attempts,
  j.failure_streak,
  j.completed_pages,
  j.next_page,
  j.records_scanned,
  j.order_preserved,
  (
    j.state = 'succeeded'
    AND j.coverage_status = 'COMPLETE_ORDERED_WINDOW'
    AND j.order_preserved
  ) AS verified_ordered_window,
  CASE
    WHEN j.state = 'succeeded'
      AND j.coverage_status = 'COMPLETE_ORDERED_WINDOW'
      AND j.order_preserved
      THEN 'VERIFIED_COMPLETE_ORDERED_WINDOW'
    WHEN j.completed_pages > 0 THEN 'PROVISIONAL_PARTIAL_PROGRESS'
    ELSE 'SOURCE_GAP_NO_COMPLETED_PAGE'
  END AS evidence_scope,
  f.source_gap_reason,
  f.recorded_at AS last_failure_at,
  f.retry_at,
  j.available_at,
  j.updated_at
FROM publication_jobs j
LEFT JOIN latest_failure f ON f.job_id = j.id
WHERE j.publication_day >= (current_date - 14)
ORDER BY j.publication_day DESC;
