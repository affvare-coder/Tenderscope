-- Read-only publication recovery evidence. This deliberately reports only the
-- bounded publication cursor fields needed to distinguish progress from full
-- ordered-window coverage. It never returns payloads, sessions or full cursors.
-- An absent due-day record is a gap in retained queue evidence.
-- Listing contact records a fetch. The worker may still be processing that page.
-- Capacity describes the existing pump's size check at report time.
-- Fresh-head priority describes the current dispatcher's 26-hour ranking rule.
WITH report_options AS (
  -- Set true to also see older daily jobs still in the recovery queue.
  SELECT false AS include_older_recovery
), report_clock AS (
  SELECT statement_timestamp() AT TIME ZONE 'Asia/Kolkata' AS checked_ist
), pump_capacity AS MATERIALIZED (
  -- Same threshold as tenderscope_private.pump_bounded_sync().
  SELECT pg_database_size(current_database()) AS database_bytes, 485000000::bigint AS guard_at_bytes
), daily_windows AS (
  SELECT checked_ist::date - days_ago AS publication_day,
    days_ago > 0 OR checked_ist::time >= time '01:00' AS enqueue_due
  FROM report_clock CROSS JOIN generate_series(0, 14) AS days(days_ago)
  UNION ALL
  SELECT older.publication_day, true AS enqueue_due
  FROM report_clock CROSS JOIN report_options
  JOIN public.sync_jobs queued_recovery ON report_options.include_older_recovery
    AND queued_recovery.state IN ('queued', 'running')
    AND queued_recovery.payload ->> 'kind' = 'publication_recovery'
    AND queued_recovery.dedupe_key ~ '^publication-head:[0-9]{4}-[0-9]{2}-[0-9]{2}$'
  CROSS JOIN LATERAL (
    SELECT substring(queued_recovery.dedupe_key FROM length('publication-head:') + 1) AS day_text
  ) key_parts
  CROSS JOIN LATERAL (
    SELECT CASE WHEN pg_input_is_valid(key_parts.day_text, 'date')
      THEN key_parts.day_text::date END AS publication_day
  ) older
  WHERE older.publication_day < checked_ist::date - 14
), publication_jobs AS (
  SELECT
    j.id,
    d.publication_day,
    j.state,
    j.payload ->> 'kind' AS publication_job_kind,
    j.attempts,
    j.failure_streak,
    j.created_at,
    j.available_at,
    j.updated_at,
    j.lease_until,
    CASE WHEN j.state = 'queued' AND j.available_at <= statement_timestamp()
      AND j.payload ->> 'kind' = 'publication' AND j.payload ->> 'coverage_mode' = 'daily_head'
      AND NOT (j.cursor ? 'publication')
      THEN CASE WHEN j.created_at > statement_timestamp() - interval '26 hours'
        THEN 'ELIGIBLE_FRESH_DAILY_HEAD' ELSE 'OUTSIDE_FRESH_DAILY_HEAD_WINDOW' END
    END AS fresh_daily_head_priority,
    CASE WHEN parsed.listing_contact BETWEEN j.created_at AND statement_timestamp()
      THEN parsed.listing_contact END AS last_listing_contact_at,
    parsed.next_page,
    CASE WHEN raw.pages IS NULL THEN 0 ELSE parsed.completed_pages END AS completed_pages,
    CASE WHEN raw.scanned IS NULL THEN 0 ELSE parsed.records_scanned END AS records_scanned,
    (raw.page IS NULL OR parsed.next_page IS NOT NULL
      -- The worker saves JSON null at the end of the source listing.
      OR (raw.page = 'null'::jsonb
        AND (j.cursor #> '{publication,complete}') IS NOT DISTINCT FROM 'true'::jsonb))
      AND (raw.pages IS NULL OR parsed.completed_pages IS NOT NULL)
      AND (raw.scanned IS NULL OR parsed.records_scanned IS NOT NULL) AS counters_valid,
    ((j.stats -> 'publication_order_verified') IS NOT DISTINCT FROM 'true'::jsonb) AS order_preserved,
    j.stats ->> 'publication_coverage_status' AS coverage_status,
    (
      ((j.cursor #> '{publication,complete}') = 'true'::jsonb
        AND j.cursor #> '{publication,pending}' IS NULL
        AND (parsed.next_page IS NOT NULL OR raw.page = 'null'::jsonb))
      -- Cold archiving replaces a succeeded job's cursor with an empty object.
      OR (j.cursor = '{}'::jsonb AND jsonb_typeof(j.payload -> '__archived') = 'string'
        AND nullif(btrim(j.payload ->> '__archived'), '') IS NOT NULL)
    ) IS TRUE AS terminal_checkpoint,
    -- Archived jobs lose the cursor but retain stats. Older workers can
    -- increase publication_pages without increasing publication_validated_pages.
    CASE WHEN (j.stats ? 'publication_validated_pages')
        OR j.cursor #>> '{publication,guard_version}' = '4'
      THEN (j.stats -> 'publication_validated_pages' = to_jsonb(parsed.completed_pages)) IS TRUE
      ELSE true
    END AS validation_history_matches,
    parsed.receipt_start,
    (parsed.receipt_start < j.created_at AND (
      parsed.receipt_start = parsed.requested_start
      -- Archived daily jobs omit the payload window. The enqueue function
      -- fixes it at 26 hours before the job timestamp.
      OR (j.payload ? '__archived' AND NOT (j.payload ? 'window_start')
        AND parsed.receipt_start = j.created_at - interval '26 hours')
    )) IS TRUE AS window_start_verified,
    CASE
      WHEN j.stats ->> 'publication_completed_at' ~ raw.timestamp_pattern
        AND pg_input_is_valid(j.stats ->> 'publication_completed_at', 'timestamp with time zone')
      THEN (j.stats ->> 'publication_completed_at')::timestamptz
    END AS completed_at,
    j.stats -> 'coverage_errors' AS coverage_errors
  FROM daily_windows d
  JOIN public.sync_jobs j ON j.dedupe_key = 'publication-head:' || to_char(d.publication_day, 'YYYY-MM-DD')
  CROSS JOIN LATERAL (
    SELECT j.cursor #> '{publication,page}' AS page,
      j.stats -> 'publication_pages' AS pages, j.stats -> 'records_scanned' AS scanned,
      j.stats ->> 'last_gem_contact' AS listing_contact,
      j.stats ->> 'publication_window_start' AS receipt_start, j.payload ->> 'window_start' AS requested_start,
      '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]+)?(Z|[+-][0-9]{2}:[0-9]{2})$' AS timestamp_pattern
  ) raw
  CROSS JOIN LATERAL (
    SELECT
      CASE WHEN raw.listing_contact ~ raw.timestamp_pattern
        AND pg_input_is_valid(raw.listing_contact, 'timestamp with time zone')
        THEN raw.listing_contact::timestamptz END AS listing_contact,
      CASE WHEN jsonb_typeof(raw.page) = 'number' AND raw.page::text ~ '^[1-9][0-9]*$'
        AND pg_input_is_valid(raw.page::text, 'integer') THEN raw.page::text::integer END AS next_page,
      CASE WHEN jsonb_typeof(raw.pages) = 'number' AND raw.pages::text ~ '^[0-9]+$'
        AND pg_input_is_valid(raw.pages::text, 'integer') THEN raw.pages::text::integer END AS completed_pages,
      CASE WHEN jsonb_typeof(raw.scanned) = 'number' AND raw.scanned::text ~ '^[0-9]+$'
        AND pg_input_is_valid(raw.scanned::text, 'integer') THEN raw.scanned::text::integer END AS records_scanned,
      CASE WHEN raw.receipt_start ~ raw.timestamp_pattern
        AND pg_input_is_valid(raw.receipt_start, 'timestamp with time zone')
        THEN raw.receipt_start::timestamptz END AS receipt_start,
      CASE WHEN raw.requested_start ~ raw.timestamp_pattern
        AND pg_input_is_valid(raw.requested_start, 'timestamp with time zone')
        THEN raw.requested_start::timestamptz END AS requested_start
  ) parsed
  WHERE j.payload ->> 'kind' IN ('publication', 'publication_recovery')
), classified_jobs AS (
  SELECT j.*, (
    j.state = 'succeeded'
    AND j.publication_job_kind = 'publication'
    AND j.coverage_status = 'COMPLETE_ORDERED_WINDOW'
    AND j.terminal_checkpoint
    AND j.validation_history_matches
    AND j.order_preserved
    AND j.window_start_verified
    AND j.completed_at BETWEEN j.created_at AND statement_timestamp()
    AND j.coverage_errors = '0'::jsonb
    AND j.counters_valid AND j.completed_pages > 0 AND j.records_scanned > 0
  ) IS TRUE AS verified_ordered_window
  FROM publication_jobs j
), second_turn_pool AS (
  -- Match the candidate's additional eligibility after a non-publication
  -- claim. The date window limits display only.
  SELECT j.id, j.updated_at, j.created_at,
    CASE
      WHEN jsonb_typeof(j.stats -> 'publication_pages') = 'number'
        AND j.stats ->> 'publication_pages' ~ '^[1-9][0-9]*$'
        AND pg_input_is_valid(j.stats ->> 'publication_pages', 'integer')
        THEN 'OVERDUE_CONTINUATION'
      WHEN j.created_at <= statement_timestamp() - interval '26 hours'
        AND j.attempts = 0 AND j.failure_streak = 0 AND j.cursor = '{}'::jsonb
        AND coalesce(j.stats -> 'publication_pages', '0'::jsonb) = '0'::jsonb
        AND coalesce(j.stats -> 'records_scanned', '0'::jsonb) = '0'::jsonb
        THEN 'AGED_FIRST_ATTEMPT'
    END AS basis
  FROM public.sync_jobs j
  WHERE j.state = 'queued'
    AND j.payload ->> 'kind' = 'publication'
    AND j.payload ->> 'coverage_mode' = 'daily_head'
    AND j.available_at <= statement_timestamp() - interval '4 hours'
), second_turn_ranks AS (
  SELECT id, basis,
    rank() OVER (ORDER BY updated_at ASC, created_at DESC) AS candidate_second_turn_rank,
    CASE WHEN basis = 'OVERDUE_CONTINUATION'
      THEN rank() OVER (PARTITION BY basis ORDER BY updated_at ASC, created_at DESC)
    END AS candidate_continuation_rank
  FROM second_turn_pool
  WHERE basis IS NOT NULL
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
  CASE WHEN j.verified_ordered_window THEN j.receipt_start END AS verified_window_start,
  CASE WHEN j.verified_ordered_window THEN j.completed_at END AS verified_receipt_completed_at,
  CASE
    WHEN j.verified_ordered_window THEN 'VERIFIED_COMPLETE_ORDERED_WINDOW'
    WHEN j.id IS NULL THEN 'DAILY_JOB_RECORD_MISSING'
    WHEN NOT j.counters_valid THEN 'PROVISIONAL_INVALID_PROGRESS_COUNTERS'
    WHEN j.state = 'succeeded' AND j.coverage_status = 'COMPLETE_ORDERED_WINDOW'
      AND NOT j.terminal_checkpoint THEN 'PROVISIONAL_INCOMPLETE_CHECKPOINT'
    WHEN j.coverage_status = 'PROVISIONAL_LEGACY_CHECKPOINT'
      OR (j.state = 'succeeded' AND j.coverage_status = 'COMPLETE_ORDERED_WINDOW'
        AND NOT j.validation_history_matches) THEN 'PROVISIONAL_LEGACY_CHECKPOINT'
    WHEN j.completed_pages > 0 THEN 'PROVISIONAL_PARTIAL_PROGRESS'
    WHEN j.state IN ('queued', 'running') AND j.attempts = 0 AND j.failure_streak = 0
      AND coalesce(j.next_page, 1) = 1 AND j.completed_pages = 0 AND j.records_scanned = 0
      AND j.last_listing_contact_at IS NULL AND f.job_id IS NULL
      THEN CASE WHEN j.state = 'running' THEN 'FIRST_ATTEMPT_CLAIMED' ELSE 'AWAITING_FIRST_ATTEMPT' END
    WHEN starts_with(f.source_gap_reason, 'OFFICIAL_SOURCE_') THEN 'SOURCE_GAP_NO_COMPLETED_PAGE'
    WHEN f.source_gap_reason IN ('WORKER_PAGE_LIMIT_REACHED', 'PUBLICATION_WORKER_ERROR', 'WORKER_LEASE_EXPIRED')
      THEN 'WORKER_GAP_NO_COMPLETED_PAGE'
    ELSE 'PROVISIONAL_NO_COMPLETED_PAGE'
  END AS evidence_scope,
  f.source_gap_reason,
  f.recorded_at AS last_failure_at,
  f.retry_at,
  j.available_at,
  CASE
    WHEN j.verified_ordered_window THEN 'COMPLETE_NO_RETRY'
    WHEN j.id IS NULL THEN 'NO_JOB_RECORD'
    WHEN j.state = 'running' THEN CASE
      WHEN j.lease_until IS NULL THEN 'RUNNING_LEASE_UNAVAILABLE'
      WHEN j.lease_until > statement_timestamp() THEN 'RUNNING_LEASE_ACTIVE'
      ELSE 'RUNNING_LEASE_EXPIRED'
    END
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
  overdue.candidate_continuation_rank,
  j.fresh_daily_head_priority,
  j.updated_at,
  j.last_listing_contact_at,
  j.publication_job_kind,
  CASE WHEN j.state = 'running' THEN j.lease_until END AS worker_lease_until,
  capacity.database_bytes >= capacity.guard_at_bytes AS native_pump_guard_reached,
  greatest(0, capacity.guard_at_bytes - capacity.database_bytes) AS native_pump_headroom_bytes,
  overdue.basis AS candidate_second_turn_basis,
  overdue.candidate_second_turn_rank
FROM daily_windows d CROSS JOIN pump_capacity capacity
LEFT JOIN classified_jobs j ON j.publication_day = d.publication_day
LEFT JOIN second_turn_ranks overdue ON overdue.id = j.id
LEFT JOIN LATERAL (
  SELECT failure.job_id, failure.recorded_at, failure.retry_at,
    CASE split_part(failure.error, ':', 1)
      WHEN 'NETWORK_ERROR' THEN 'OFFICIAL_SOURCE_NETWORK_ERROR'
      WHEN 'TIMEOUT' THEN 'OFFICIAL_SOURCE_TIMEOUT'
      WHEN 'RATE_LIMITED' THEN 'OFFICIAL_SOURCE_RATE_LIMITED'
      WHEN 'SOURCE_UNAVAILABLE' THEN 'OFFICIAL_SOURCE_UNAVAILABLE'
      WHEN 'HTTP_ERROR' THEN 'OFFICIAL_SOURCE_HTTP_ERROR'
      WHEN 'ACCESS_RESTRICTED' THEN 'OFFICIAL_SOURCE_ACCESS_RESTRICTED'
      WHEN 'CSRF_MISSING' THEN 'OFFICIAL_SOURCE_SESSION_REJECTED'
      WHEN 'CSRF_EXPIRED' THEN 'OFFICIAL_SOURCE_SESSION_REJECTED'
      WHEN 'SOURCE_ERROR' THEN 'OFFICIAL_SOURCE_RESPONSE_INVALID'
      WHEN 'SOURCE_SCHEMA_CHANGED' THEN 'OFFICIAL_SOURCE_RESPONSE_INVALID'
      WHEN 'INVALID_LISTING' THEN 'OFFICIAL_SOURCE_RESPONSE_INVALID'
      WHEN 'PUBLICATION_SOURCE_EMPTY' THEN 'OFFICIAL_SOURCE_PAGE_UNVERIFIED'
      WHEN 'INCOMPLETE_SOURCE_PAGE' THEN 'OFFICIAL_SOURCE_PAGE_UNVERIFIED'
      WHEN 'PAGINATION_MISMATCH' THEN 'OFFICIAL_SOURCE_PAGE_UNVERIFIED'
      WHEN 'PAGE_LIMIT_REACHED' THEN 'WORKER_PAGE_LIMIT_REACHED'
      WHEN 'PUBLICATION_WORKER_ERROR' THEN 'PUBLICATION_WORKER_ERROR'
      WHEN 'lease_expired' THEN 'WORKER_LEASE_EXPIRED'
      ELSE 'OTHER_RECORDED_FAILURE'
    END AS source_gap_reason
  FROM public.sync_job_failures failure
  WHERE failure.job_id = j.id
  ORDER BY failure.recorded_at DESC, failure.attempt DESC
  LIMIT 1
) f ON true
WHERE d.enqueue_due OR j.id IS NOT NULL
ORDER BY d.publication_day DESC;
