// Usage: node native-pump-capacity-evidence-fixtures.mjs | psql -X -v ON_ERROR_STOP=1
import {readFileSync} from 'node:fs';

const report = readFileSync(new URL('./native-pump-capacity-evidence.sql', import.meta.url), 'utf8')
  .trim().replace(/;$/, '')
  .replace('statement_timestamp()', 'fixture.at')
  .replace('pg_database_size(current_database())', 'fixture.size')
  .replace('tenderscope_private.sync_budget_allowance(c.checked_at)', 'fixture.allowance')
  .replaceAll('public.system_alerts', '(SELECT * FROM fixture_alerts WHERE scenario = fixture.id)')
  .replaceAll('public.sync_jobs', '(SELECT * FROM fixture_jobs WHERE scenario = fixture.id)')
  .replace('net._http_response', 'fixture_responses')
  .replaceAll('public.sync_state', '(SELECT * FROM fixture_state WHERE scenario = fixture.id)');

process.stdout.write(`WITH fixtures(id, size, expected, expected_bytes, expect_alert, wake_age,
  allowance, budget_date, budget_calls, expected_calls, expected_budget_status) AS (
  VALUES
    (1, 484999999::bigint, 'BELOW_GUARD', 1::bigint, false, interval '1 minute',
      225, '2026-12-21', '225', 225, 'WAKE_BUDGET_EXHAUSTED'),
    (2, 485000000, 'CAPACITY_GUARD_BLOCKS_PUMP', 0, false, interval '2 minutes',
      225, '2026-12-21', '224', 224, 'WAKE_BUDGET_AVAILABLE'),
    (3, 485100000, 'CAPACITY_GUARD_BLOCKS_PUMP', -100000, true, interval '20 minutes',
      225, '2026-12-20', '360', 0, 'WAKE_BUDGET_AVAILABLE'),
    (4, 484999999, 'BELOW_GUARD_ALERT_STILL_OPEN', 1, true, interval '10 minutes',
      225, '2026-12-21', '2147483648', NULL, 'WAKE_BUDGET_STATE_INVALID'),
    (5, 484000000, 'BELOW_GUARD', 1000000, false, NULL,
      225, NULL, NULL, 0, 'WAKE_BUDGET_AVAILABLE'),
    (6, 484000000, 'BELOW_GUARD', 1000000, false, interval '-1 minute',
      361, '2026-12-21', '360', 360, 'WAKE_BUDGET_EXHAUSTED'),
    (7, 484000000, 'BELOW_GUARD', 1000000, false, interval '1 minute',
      225, '2026-12-21', '-1', -1, 'WAKE_BUDGET_STATE_INVALID')
), fixture_clock AS (
  SELECT timestamptz '2026-12-21T09:30:00Z' AS at
), fixture_alerts AS (
  SELECT id AS scenario, 'DATABASE_BUDGET_GUARD' AS code, 'daily' AS mode,
    at - interval '15 minutes' AS first_detected_at, at - interval '2 minutes' AS last_detected_at,
    CASE WHEN id NOT IN (3, 4) THEN at - interval '1 minute' END AS resolved_at
  FROM fixtures CROSS JOIN fixture_clock WHERE id IN (1, 3, 4)
  UNION ALL
  SELECT 6, 'DATABASE_BUDGET_GUARD','different_mode', at,at,NULL FROM fixture_clock
), fixture_state AS (
  SELECT id AS scenario, 'daily_worker_budget' AS key, at - wake_age AS updated_at,
    jsonb_build_object('date',budget_date,'calls',budget_calls,'last_request_id',
      CASE WHEN id=4 THEN '9223372036854775808' ELSE id::text END) AS state
  FROM fixtures CROSS JOIN fixture_clock WHERE wake_age IS NOT NULL
), fixture_responses AS (
  SELECT r.id, r.status_code, r.timed_out, at + r.offset_from_now AS created
  FROM fixture_clock CROSS JOIN (VALUES
    (1::bigint,200,false,interval '-30 seconds'),
    (1,500,false,interval '-2 minutes'),
    (2,NULL,true,interval '-1 minute'),
    (3,200,false,interval '1 minute'),
    (7,503,false,interval '-30 seconds')
  ) r(id,status_code,timed_out,offset_from_now)
), response_expectations(id, status, http_status, response_age) AS (
  VALUES
    (1,'WAKE_HTTP_RESPONSE_OK',200,interval '30 seconds'),
    (2,'WAKE_HTTP_TIMEOUT',NULL,interval '1 minute'),
    (3,'WAKE_RESPONSE_NOT_OBSERVED',NULL,NULL),
    (4,'WAKE_REQUEST_ID_UNAVAILABLE',NULL,NULL),
    (5,'NO_COUNTED_WAKE',NULL,NULL),
    (6,'NO_COUNTED_WAKE',NULL,NULL),
    (7,'WAKE_HTTP_RESPONSE_ERROR',503,interval '30 seconds')
), fixture_jobs AS (
  SELECT id AS scenario, j.state, at + j.available_offset AS available_at,
    jsonb_build_object('kind',j.kind) AS payload
  FROM fixtures CROSS JOIN fixture_clock CROSS JOIN (VALUES
    ('queued','publication',interval '0'),('queued','publication_recovery',interval '-4 hours'),
    ('queued','publication',interval '1 minute'),('running','publication',interval '-1 minute'),
    ('queued','document',interval '-2 days'),('succeeded','publication',interval '-10 days')
  ) j(state,kind,available_offset)
  WHERE id <> 5 OR j.kind <> 'publication_recovery'
), checks AS (
  SELECT
    r.pump_capacity_status IS NOT DISTINCT FROM fixture.expected
    AND r.bytes_before_guard IS NOT DISTINCT FROM fixture.expected_bytes
    AND r.open_guard_first_observed_at IS NOT DISTINCT FROM
      (CASE WHEN fixture.expect_alert THEN fixture.at - interval '15 minutes' END)
    AND r.open_guard_last_observed_at IS NOT DISTINCT FROM
      (CASE WHEN fixture.expect_alert THEN fixture.at - interval '2 minutes' END)
    AND r.last_counted_native_wake_at IS NOT DISTINCT FROM
      (CASE WHEN fixture.wake_age >= interval '0' THEN fixture.at - fixture.wake_age END)
    AND r.budget_day_ist = '2026-12-21'
    AND r.counted_native_wakes_today IS NOT DISTINCT FROM fixture.expected_calls
    AND r.native_wake_allowance_to_now = least(360, fixture.allowance)
    AND r.native_wake_budget_status = fixture.expected_budget_status
    AND r.native_wake_response_status IS NOT DISTINCT FROM response.status
    AND r.last_native_wake_http_status IS NOT DISTINCT FROM response.http_status
    AND r.last_native_wake_response_at IS NOT DISTINCT FROM fixture.at - response.response_age
    AND r.publication_retries_due = CASE WHEN fixture.id=5 THEN 1 ELSE 2 END
    AND r.publication_lane_jobs_due = 1 AND r.oldest_publication_lane_due_at = fixture.at
    AND r.recovery_lane_jobs_due = CASE WHEN fixture.id=5 THEN 0 ELSE 1 END
    AND r.oldest_recovery_lane_due_at IS NOT DISTINCT FROM
      (CASE WHEN fixture.id<>5 THEN fixture.at - interval '4 hours' END)
    AND r.publication_retries_in_backoff = 1 AND r.publication_jobs_running = 1 AS passed
  FROM (SELECT * FROM fixtures CROSS JOIN fixture_clock) fixture
  JOIN response_expectations response ON response.id=fixture.id
  LEFT JOIN LATERAL (
${report}
  ) r ON true
)
SELECT count(*) AS cases_checked, count(*) FILTER (WHERE passed) AS passed,
  1 / (bool_and(passed IS TRUE)::int) AS all_passed FROM checks;
`);
