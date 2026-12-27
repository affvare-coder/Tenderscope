// Usage: node parser-cache-release-preflight-fixtures.mjs | psql -X -v ON_ERROR_STOP=1
import {readFileSync} from 'node:fs';

const report = readFileSync(new URL('./parser-cache-release-preflight.sql', import.meta.url), 'utf8')
  .trim().replace(/;$/, '')
  .replace('statement_timestamp()', 'input.checked_at')
  .replace('FROM pg_locks l', 'FROM (SELECT * FROM fixture_locks WHERE scenario = input.id) l')
  .replace("'public.document_parse_cache'::regclass", '10')
  .replace('(SELECT oid FROM pg_database WHERE datname = current_database())', '1')
  .replace('pg_backend_pid()', '99')
  .replace('public.sync_jobs', '(SELECT * FROM fixture_jobs WHERE scenario = input.id)')
  .replace('public.sync_state', '(SELECT * FROM fixture_state WHERE scenario = input.id)');

process.stdout.write(`WITH cases(id, expected, held, waiting, anonymous, active, expired, missing, retention) AS (
  VALUES
    (1, 'NO_VISIBLE_LOCK_OR_LEASE_BLOCKER', 0, 0, 0, 0, 0, 0, 'NO_RECORDED_LEASE'),
    (2, 'CACHE_RELATION_LOCK_OBSERVED', 1, 1, 1, 1, 0, 0, 'ACTIVE_LEASE'),
    (3, 'ACTIVE_WORKER_LEASE_OBSERVED', 0, 0, 0, 1, 0, 0, 'NO_RECORDED_LEASE'),
    (4, 'RUNNING_WORKER_NEEDS_RECONCILIATION', 0, 0, 0, 0, 1, 1, 'NO_RECORDED_LEASE'),
    (5, 'ACTIVE_RETENTION_LEASE_OBSERVED', 0, 0, 0, 0, 0, 0, 'ACTIVE_LEASE'),
    (6, 'NO_VISIBLE_LOCK_OR_LEASE_BLOCKER', 0, 0, 0, 0, 0, 0, 'EXPIRED_LEASE'),
    (7, 'RETENTION_LEASE_TIMESTAMP_INVALID', 0, 0, 0, 0, 0, 0, 'LEASE_TIMESTAMP_INVALID'),
    (8, 'CACHE_RELATION_LOCK_OBSERVED', 0, 1, 0, 0, 0, 0, 'NO_RECORDED_LEASE')
), fixture_clock AS (
  SELECT timestamptz '2026-12-26 19:30:00+00' AS checked_at
), fixture_locks(scenario, locktype, relation, database, pid, granted) AS (
  VALUES (1, 'relation', 10, 1, 99, true), (1, 'relation', 10, 2, 22, false),
    (1, 'relation', 11, 1, 22, true), (1, 'page', 10, 1, 22, true),
    (2, 'relation', 10, 1, NULL, true), (2, 'relation', 10, 1, 22, false),
    (8, 'relation', 10, 1, 22, false)
), fixture_jobs AS (
  SELECT j.scenario, j.state, c.checked_at + j.lease_offset AS lease_until
  FROM fixture_clock c CROSS JOIN (VALUES
    (1, 'queued', interval '2 minutes'), (2, 'running', interval '1 second'),
    (3, 'running', interval '1 minute'), (4, 'running', interval '0'), (4, 'running', NULL)
  ) j(scenario,state,lease_offset)
), fixture_state AS (
  SELECT s.scenario, 'retention_budget' AS key, jsonb_build_object('lease_until', s.lease_text) AS state
  FROM (VALUES (2, '2026-12-26 19:31:00+00'), (5, '2026-12-26 19:30:01+00'),
    (6, '2026-12-26 19:30:00+00'), (7, 'invalid')) s(scenario,lease_text)
), checks AS (
  SELECT row(r.preflight_status,r.held_cache_relation_locks,r.waiting_cache_relation_locks,
    r.cache_relation_locks_without_backend,r.active_worker_leases,r.expired_running_worker_leases,
    r.running_workers_without_lease,r.retention_lease_status)
    IS NOT DISTINCT FROM row(input.expected,input.held,input.waiting,input.anonymous,input.active,
    input.expired,input.missing,input.retention) AS passed
  FROM (SELECT * FROM cases CROSS JOIN fixture_clock) input
  LEFT JOIN LATERAL (
${report}
  ) r ON true
)
SELECT count(*) AS cases_checked, count(*) FILTER (WHERE passed) AS passed,
  1 / (bool_and(passed IS TRUE)::int) AS all_passed FROM checks;
`);
