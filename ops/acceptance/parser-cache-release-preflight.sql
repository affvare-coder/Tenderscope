-- Run read-only at the start of an approved parser-cache maintenance window.
-- A rewrite would need ACCESS EXCLUSIVE on the cache. This query observes locks
-- and leases without acquiring a release lock or pausing the existing worker.
-- A clear snapshot still requires an exclusive-lock check and verification of
-- the current backup, dependencies, disk and WAL in the release session.
WITH clock AS (
  SELECT statement_timestamp() AS checked_at
), cache_locks AS (
  SELECT count(*) FILTER (WHERE l.granted) AS held,
    count(*) FILTER (WHERE NOT l.granted) AS waiting,
    count(*) FILTER (WHERE l.pid IS NULL) AS without_backend
  FROM pg_locks l
  WHERE l.locktype = 'relation'
    AND l.relation = 'public.document_parse_cache'::regclass
    AND l.database = (SELECT oid FROM pg_database WHERE datname = current_database())
    AND l.pid IS DISTINCT FROM pg_backend_pid()
), workers AS (
  SELECT count(*) FILTER (WHERE j.lease_until > c.checked_at) AS active_leases,
    count(*) FILTER (WHERE j.lease_until <= c.checked_at) AS expired_leases,
    count(*) FILTER (WHERE j.lease_until IS NULL) AS missing_leases
  FROM public.sync_jobs j CROSS JOIN clock c
  WHERE j.state = 'running'
), retention AS (
  SELECT s.state ->> 'lease_until' AS lease_text,
    CASE WHEN pg_input_is_valid(s.state ->> 'lease_until', 'timestamp with time zone')
      THEN (s.state ->> 'lease_until')::timestamptz END AS lease_until
  FROM clock c LEFT JOIN public.sync_state s ON s.key = 'retention_budget'
)
SELECT c.checked_at, l.held AS held_cache_relation_locks, l.waiting AS waiting_cache_relation_locks,
  l.without_backend AS cache_relation_locks_without_backend,
  w.active_leases AS active_worker_leases, w.expired_leases AS expired_running_worker_leases,
  w.missing_leases AS running_workers_without_lease,
  CASE
    WHEN r.lease_text IS NULL THEN 'NO_RECORDED_LEASE'
    WHEN r.lease_until IS NULL THEN 'LEASE_TIMESTAMP_INVALID'
    WHEN r.lease_until > c.checked_at THEN 'ACTIVE_LEASE'
    ELSE 'EXPIRED_LEASE' END AS retention_lease_status,
  CASE
    WHEN l.held > 0 OR l.waiting > 0 THEN 'CACHE_RELATION_LOCK_OBSERVED'
    WHEN w.active_leases > 0 THEN 'ACTIVE_WORKER_LEASE_OBSERVED'
    WHEN w.expired_leases > 0 OR w.missing_leases > 0 THEN 'RUNNING_WORKER_NEEDS_RECONCILIATION'
    WHEN r.lease_text IS NOT NULL AND r.lease_until IS NULL THEN 'RETENTION_LEASE_TIMESTAMP_INVALID'
    WHEN r.lease_until > c.checked_at THEN 'ACTIVE_RETENTION_LEASE_OBSERVED'
    ELSE 'NO_VISIBLE_LOCK_OR_LEASE_BLOCKER' END AS preflight_status
FROM clock c CROSS JOIN cache_locks l CROSS JOIN workers w CROSS JOIN retention r;
