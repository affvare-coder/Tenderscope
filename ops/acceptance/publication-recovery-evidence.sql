-- Read-only publication recovery evidence. This deliberately reports only the
-- bounded publication cursor fields needed to distinguish progress from full
-- ordered-window coverage. It never returns payloads, sessions or full cursors.
-- An absent due-day record is a gap in retained queue evidence.
WITH report_clock AS (
  SELECT statement_timestamp() AT TIME ZONE 'Asia/Kolkata' AS checked_ist
), daily_windows AS (
  SELECT checked_ist::date - days_ago AS publication_day,
    days_ago > 0 OR checked_ist::time >= time '01:00' AS enqueue_due
  FROM report_clock CROSS JOIN generate_series(0, 14) AS days(days_ago)
), publication_jobs AS (
  SELECT
    j.id,
    d.publication_day,
    j.state,
    j.attempts,
    j.failure_streak,
    j.created_at,
    j.available_at,
    j.updated_at,
    NULLIF(j.cursor #>> '{publication,page}', '')::integer AS next_page,
    COALESCE(NULLIF(j.stats ->> 'publication_pages', '')::integer, 0) AS completed_pages,
    COALESCE(NULLIF(j.stats ->> 'records_scanned', '')::integer, 0) AS records_scanned,
    ((j.stats -> 'publication_order_verified') IS NOT DISTINCT FROM 'true'::jsonb) AS order_preserved,
    j.stats ->> 'publication_coverage_status' AS coverage_status,
    CASE
      WHEN j.stats ->> 'publication_completed_at' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]+)?(Z|[+-][0-9]{2}:[0-9]{2})$'
        AND pg_input_is_valid(j.stats ->> 'publication_completed_at', 'timestamp with time zone')
      THEN (j.stats ->> 'publication_completed_at')::timestamptz
    END AS completed_at,
    j.stats -> 'coverage_errors' AS coverage_errors
  FROM daily_windows d
  JOIN public.sync_jobs j ON j.dedupe_key = 'publication-head:' || to_char(d.publication_day, 'YYYY-MM-DD')
  WHERE j.payload ->> 'kind' = 'publication'
), classified_jobs AS (
  SELECT j.*, (
    j.state = 'succeeded'
    AND j.coverage_status = 'COMPLETE_ORDERED_WINDOW'
    AND j.order_preserved
    AND j.completed_at BETWEEN j.created_at AND statement_timestamp()
    AND j.coverage_errors = '0'::jsonb
  ) IS TRUE AS verified_ordered_window
  FROM publication_jobs j
), latest_failure AS (
  SELECT DISTINCT ON (f.job_id)
    f.job_id,
    f.recorded_at,
    f.retry_at,
    CASE split_part(f.error, ':', 1)
      WHEN 'NETWORK_ERROR' THEN 'OFFICIAL_SOURCE_NETWORK_ERROR'
      WHEN 'TIMEOUT' THEN 'OFFICIAL_SOURCE_TIMEOUT'
      WHEN 'SOURCE_UNAVAILABLE' THEN 'OFFICIAL_SOURCE_UNAVAILABLE'
      WHEN 'HTTP_ERROR' THEN 'OFFICIAL_SOURCE_HTTP_ERROR'
      WHEN 'ACCESS_RESTRICTED' THEN 'OFFICIAL_SOURCE_ACCESS_RESTRICTED'
      WHEN 'CSRF_MISSING' THEN 'OFFICIAL_SOURCE_SESSION_REJECTED'
      WHEN 'CSRF_EXPIRED' THEN 'OFFICIAL_SOURCE_SESSION_REJECTED'
      WHEN 'SOURCE_ERROR' THEN 'OFFICIAL_SOURCE_RESPONSE_INVALID'
      WHEN 'SOURCE_SCHEMA_CHANGED' THEN 'OFFICIAL_SOURCE_RESPONSE_INVALID'
      WHEN 'PUBLICATION_SOURCE_EMPTY' THEN 'OFFICIAL_SOURCE_PAGE_UNVERIFIED'
      WHEN 'INCOMPLETE_SOURCE_PAGE' THEN 'OFFICIAL_SOURCE_PAGE_UNVERIFIED'
      WHEN 'PAGINATION_MISMATCH' THEN 'OFFICIAL_SOURCE_PAGE_UNVERIFIED'
      WHEN 'PAGE_LIMIT_REACHED' THEN 'WORKER_PAGE_LIMIT_REACHED'
      WHEN 'PUBLICATION_WORKER_ERROR' THEN 'PUBLICATION_WORKER_ERROR'
      WHEN 'lease_expired' THEN 'WORKER_LEASE_EXPIRED'
      ELSE 'OTHER_RECORDED_FAILURE'
    END AS source_gap_reason
  FROM public.sync_job_failures f
  ORDER BY f.job_id, f.recorded_at DESC
)
SELECT
  d.publication_day,
  j.state AS queue_state,
  j.attempts,
  j.failure_streak,
  j.completed_pages,
  j.next_page,
  j.records_scanned,
  j.order_preserved,
  COALESCE(j.verified_ordered_window, false) AS verified_ordered_window,
  CASE
    WHEN j.verified_ordered_window THEN 'VERIFIED_COMPLETE_ORDERED_WINDOW'
    WHEN j.id IS NULL THEN 'DAILY_JOB_RECORD_MISSING'
    WHEN j.completed_pages > 0 THEN 'PROVISIONAL_PARTIAL_PROGRESS'
    WHEN j.state = 'queued' AND j.attempts = 0 AND j.failure_streak = 0
      AND j.next_page IS NULL AND j.records_scanned = 0 AND f.job_id IS NULL
      THEN 'AWAITING_FIRST_ATTEMPT'
    ELSE 'SOURCE_GAP_NO_COMPLETED_PAGE'
  END AS evidence_scope,
  f.source_gap_reason,
  f.recorded_at AS last_failure_at,
  f.retry_at,
  j.available_at,
  CASE
    WHEN j.verified_ordered_window THEN 'COMPLETE_NO_RETRY'
    WHEN j.id IS NULL THEN 'NO_JOB_RECORD'
    WHEN j.state <> 'queued' THEN 'NOT_QUEUED'
    WHEN j.available_at > statement_timestamp() THEN 'BACKOFF_ACTIVE'
    WHEN j.available_at <= statement_timestamp() - interval '4 hours' THEN 'ELIGIBLE_WAIT_OVER_4H'
    ELSE 'ELIGIBLE_WAIT_UNDER_4H'
  END AS retry_status,
  CASE
    WHEN j.state = 'queued' AND j.available_at <= statement_timestamp()
      THEN greatest(0, extract(epoch FROM statement_timestamp() - j.available_at))::bigint
    ELSE NULL
  END AS eligible_wait_seconds,
  j.updated_at
FROM daily_windows d
LEFT JOIN classified_jobs j ON j.publication_day = d.publication_day
LEFT JOIN latest_failure f ON f.job_id = j.id
WHERE d.enqueue_due OR j.id IS NOT NULL
ORDER BY d.publication_day DESC;
