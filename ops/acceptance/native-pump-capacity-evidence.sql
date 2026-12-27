-- Read-only snapshot for an approved capacity recovery session. Run before and
-- after the session. A newer counted wake documents a wake request only.
-- The wake budget is a separate check. An available slot does not confirm a wake.
-- Compare the wake to the latest guard resolution. The pump can resolve the
-- guard and count a wake in the same transaction at the same timestamp.
-- A post-guard 2xx response confirms HTTP transport to the worker endpoint.
-- Due times describe queue eligibility across all retained jobs in each lane.
-- Use publication-recovery-evidence.sql for page progress and source coverage.
WITH capacity AS MATERIALIZED (
  SELECT statement_timestamp() AS checked_at,
    pg_database_size(current_database()) AS database_bytes,
    485000000::bigint AS guard_at_bytes
), guard_alert AS (
  SELECT min(first_detected_at) FILTER (WHERE resolved_at IS NULL) AS first_observed_at,
    max(last_detected_at) FILTER (WHERE resolved_at IS NULL) AS last_observed_at,
    count(*) FILTER (WHERE resolved_at IS NULL) > 0 AS alert_open,
    max(resolved_at) FILTER (WHERE resolved_at <= checked_at) AS last_resolved_at
  FROM public.system_alerts CROSS JOIN capacity
  WHERE code = 'DATABASE_BUDGET_GUARD' AND mode = 'daily'
), publication_queue AS (
  SELECT count(*) FILTER (WHERE j.state = 'queued' AND j.available_at <= c.checked_at) AS retry_due,
    count(*) FILTER (WHERE j.state = 'queued' AND j.available_at > c.checked_at) AS in_backoff,
    count(*) FILTER (WHERE j.state = 'queued' AND j.available_at <= c.checked_at
      AND j.payload ->> 'kind' = 'publication') AS publication_due,
    min(j.available_at) FILTER (WHERE j.state = 'queued' AND j.available_at <= c.checked_at
      AND j.payload ->> 'kind' = 'publication') AS oldest_publication_due_at,
    count(*) FILTER (WHERE j.state = 'queued' AND j.available_at <= c.checked_at
      AND j.payload ->> 'kind' = 'publication_recovery') AS recovery_due,
    min(j.available_at) FILTER (WHERE j.state = 'queued' AND j.available_at <= c.checked_at
      AND j.payload ->> 'kind' = 'publication_recovery') AS oldest_recovery_due_at,
    count(*) FILTER (WHERE j.state = 'running') AS running
  FROM public.sync_jobs j CROSS JOIN capacity c
  WHERE j.state IN ('queued', 'running')
    AND j.payload ->> 'kind' IN ('publication', 'publication_recovery')
)
SELECT c.checked_at, c.database_bytes, c.guard_at_bytes,
  c.guard_at_bytes - c.database_bytes AS bytes_before_guard,
  CASE WHEN c.database_bytes >= c.guard_at_bytes THEN 'CAPACITY_GUARD_BLOCKS_PUMP'
    WHEN a.alert_open THEN 'BELOW_GUARD_ALERT_STILL_OPEN'
    ELSE 'BELOW_GUARD' END AS pump_capacity_status,
  a.first_observed_at AS open_guard_first_observed_at,
  a.last_observed_at AS open_guard_last_observed_at,
  a.last_resolved_at AS last_guard_resolved_at,
  CASE
    WHEN c.database_bytes >= c.guard_at_bytes THEN 'CAPACITY_GUARD_BLOCKS_PUMP'
    WHEN a.alert_open THEN 'BELOW_GUARD_ALERT_STILL_OPEN'
    WHEN a.last_resolved_at IS NULL THEN 'NO_RESOLVED_GUARD_OBSERVED'
    WHEN b.counted_at IS NULL OR b.counted_at < a.last_resolved_at THEN 'AWAITING_POST_GUARD_WAKE'
    WHEN response.timed_out IS NOT TRUE AND response.status_code BETWEEN 200 AND 299
      THEN 'POST_GUARD_WAKE_HTTP_OK'
    ELSE 'POST_GUARD_WAKE_COUNTED_HTTP_UNCONFIRMED' END AS capacity_recovery_status,
  -- The pump advances this timestamp when wake_sync returns a request ID.
  b.counted_at AS last_counted_native_wake_at,
  response.created AS last_native_wake_response_at,
  CASE WHEN response.status_code BETWEEN 100 AND 599 THEN response.status_code END AS last_native_wake_http_status,
  CASE
    WHEN b.counted_at IS NULL THEN 'NO_COUNTED_WAKE'
    WHEN b.request_id IS NULL OR b.request_id <= 0 THEN 'WAKE_REQUEST_ID_UNAVAILABLE'
    WHEN response.created IS NULL THEN 'WAKE_RESPONSE_NOT_OBSERVED'
    WHEN response.timed_out IS TRUE THEN 'WAKE_HTTP_TIMEOUT'
    WHEN response.status_code BETWEEN 200 AND 299 THEN 'WAKE_HTTP_RESPONSE_OK'
    WHEN response.status_code BETWEEN 100 AND 599 THEN 'WAKE_HTTP_RESPONSE_ERROR'
    ELSE 'WAKE_RESPONSE_WITHOUT_HTTP_STATUS' END AS native_wake_response_status,
  to_char(c.checked_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS budget_day_ist,
  b.counted_calls AS counted_native_wakes_today,
  b.allowed_calls AS native_wake_allowance_to_now,
  CASE WHEN b.counted_calls IS NULL OR b.counted_calls < 0 THEN 'WAKE_BUDGET_STATE_INVALID'
    WHEN b.counted_calls >= b.allowed_calls THEN 'WAKE_BUDGET_EXHAUSTED'
    ELSE 'WAKE_BUDGET_AVAILABLE' END AS native_wake_budget_status,
  q.retry_due AS publication_retries_due,
  q.publication_due AS publication_lane_jobs_due,
  q.oldest_publication_due_at AS oldest_publication_lane_due_at,
  q.recovery_due AS recovery_lane_jobs_due,
  q.oldest_recovery_due_at AS oldest_recovery_lane_due_at,
  q.in_backoff AS publication_retries_in_backoff,
  q.running AS publication_jobs_running
FROM capacity c CROSS JOIN guard_alert a CROSS JOIN publication_queue q
LEFT JOIN public.sync_state w ON w.key = 'daily_worker_budget'
CROSS JOIN LATERAL (
  SELECT
    CASE WHEN w.updated_at <= c.checked_at THEN w.updated_at END AS counted_at,
    CASE
      WHEN w.state ->> 'date' IS DISTINCT FROM to_char(c.checked_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD')
        OR w.state ->> 'calls' IS NULL THEN 0
      WHEN pg_input_is_valid(w.state ->> 'calls', 'integer') THEN (w.state ->> 'calls')::integer
    END AS counted_calls,
    least(360, tenderscope_private.sync_budget_allowance(c.checked_at)) AS allowed_calls,
    CASE WHEN pg_input_is_valid(w.state ->> 'last_request_id', 'bigint')
      THEN (w.state ->> 'last_request_id')::bigint END AS request_id
) b
LEFT JOIN LATERAL (
  SELECT h.created, h.status_code, h.timed_out
  FROM net._http_response h
  WHERE h.id = b.request_id AND b.request_id > 0
    AND h.created BETWEEN b.counted_at AND c.checked_at
  ORDER BY h.created DESC
  LIMIT 1
) response ON true;
