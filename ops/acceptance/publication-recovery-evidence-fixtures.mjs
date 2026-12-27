// Run with: node ops/acceptance/publication-recovery-evidence-fixtures.mjs | psql -X -v ON_ERROR_STOP=1
// Pure SELECT. Any wrong or absent classification fails the query.
import {readFileSync} from 'node:fs';
const sql = readFileSync(new URL('./publication-recovery-evidence.sql', import.meta.url), 'utf8');
const report = sql.trim().replace(/;$/, '')
  .replaceAll('public.sync_jobs', 'fixture_jobs')
  .replace('public.sync_job_failures', 'fixture_failures');
const reportAt = expression => report.replaceAll('statement_timestamp()', expression);
const capacityReportAt = bytes => reportAt('(SELECT at FROM fixture_clock)')
  .replace('pg_database_size(current_database())', `${bytes}::bigint`);
process.stdout.write(`WITH cases(id, name, state, pages, patch, expected) AS (
  VALUES
    (1, 'complete', 'succeeded', 2, '{}'::jsonb, true),
    (2, 'missing timestamp', 'succeeded', 2, '{"publication_completed_at":null}', false),
    (3, 'bad timestamp', 'succeeded', 2, '{"publication_completed_at":"2026-02-30T00:00:00Z"}', false),
    (4, 'coverage errors', 'succeeded', 2, '{"coverage_errors":1}', false),
    (5, 'missing error count', 'succeeded', 2, '{"coverage_errors":null}', false),
    (6, 'string error count', 'succeeded', 2, '{"coverage_errors":"0"}', false),
    (7, 'order not proven', 'succeeded', 2, '{"publication_order_verified":false}', false),
    (8, 'coverage not proven', 'succeeded', 2, '{"publication_coverage_status":null}', false),
    (9, 'overdue queued', 'queued', 2, '{"last_gem_contact":"2026-12-05T17:29:00+05:30"}', false),
    (10, 'active backoff', 'queued', 0, '{"last_gem_contact":"2026-12-05T11:57:00Z"}', false),
    (11, 'recently eligible', 'queued', 2, '{"last_gem_contact":"2026-12-05T12:01:00Z"}', false),
    (12, 'just eligible no page', 'queued', 0, '{"last_gem_contact":"2026-02-30T00:00:00Z"}', false),
    (13, 'awaiting first attempt', 'queued', 0, '{"publication_order_verified":null,"publication_completed_at":null,"publication_coverage_status":null}', false),
    (14, 'zero attempts with prior failure', 'queued', 0, '{"last_gem_contact":"2026-09-01T00:00:00Z"}', false)
), fixture_clock AS (
  SELECT timestamptz '2026-12-05 12:00:00+00' AS at
), fixture_day AS (
  SELECT (at AT TIME ZONE 'Asia/Kolkata')::date AS day FROM fixture_clock
), fixture_jobs AS (
  SELECT id, 'publication-head:' || to_char(day - id, 'YYYY-MM-DD') AS dedupe_key,
    state, CASE WHEN id IN (13, 14) THEN 0 ELSE 1 END AS attempts, 0 AS failure_streak,
    (day - id + time '01:00') AT TIME ZONE 'Asia/Kolkata' AS created_at,
    CASE id
      WHEN 9 THEN fixture_clock.at - interval '5 hours'
      WHEN 10 THEN fixture_clock.at + interval '30 minutes'
      WHEN 11 THEN fixture_clock.at - interval '2 hours'
      WHEN 12 THEN fixture_clock.at
      ELSE fixture_clock.at
    END AS available_at,
    fixture_clock.at AS updated_at,
    NULL::timestamptz AS lease_until,
    jsonb_build_object('kind','publication','window_start', start_at) AS payload,
    CASE WHEN id IN (13, 14) THEN '{}'::jsonb
      WHEN state = 'succeeded' THEN '{"publication":{"page":null,"complete":true}}'::jsonb
      ELSE jsonb_build_object('publication',jsonb_build_object('page',CASE WHEN pages=0 THEN 1 ELSE 3 END))
    END AS cursor,
    jsonb_strip_nulls(
      '{"publication_order_verified":true,"publication_coverage_status":"COMPLETE_ORDERED_WINDOW","publication_completed_at":"2026-12-05T08:00:00.000Z","coverage_errors":0}'::jsonb
      || jsonb_build_object('publication_pages', pages, 'records_scanned', pages * 10,
        'publication_window_start', start_at) || patch
    ) AS stats
  FROM cases CROSS JOIN fixture_clock CROSS JOIN fixture_day
  CROSS JOIN LATERAL (SELECT ((day - id + time '01:00') AT TIME ZONE 'Asia/Kolkata')
    - interval '26 hours' AS start_at) windows
), fixture_failures AS (
  SELECT job_id, 1 AS attempt, fixture_clock.at - interval '2 minutes' AS recorded_at,
    fixture_clock.at + interval '30 minutes' AS retry_at, 'NETWORK_ERROR:fixture'::text AS error
  FROM fixture_clock CROSS JOIN (VALUES (10), (14)) AS failed(job_id)
), actual AS (
${reportAt('(SELECT at FROM fixture_clock)')}
), legacy_receipt_jobs AS (
  SELECT id, dedupe_key, state, attempts, failure_streak, created_at, available_at, updated_at, lease_until,
    payload, cursor, stats || '{"publication_coverage_status":"PROVISIONAL_LEGACY_CHECKPOINT"}'::jsonb AS stats
  FROM fixture_jobs WHERE id = 1
), legacy_receipt_report AS (
${reportAt('(SELECT at FROM fixture_clock)').replaceAll('fixture_jobs', 'legacy_receipt_jobs')}
), validated_page_cases(id, validation_stats, archived, expected) AS (
  VALUES
    (1, '{"publication_validated_pages":2}'::jsonb, false, true),
    (2, '{"publication_validated_pages":1}', false, false),
    (3, '{"publication_validated_pages":2}', true, true),
    (4, '{"publication_validated_pages":1}', true, false),
    (5, '{"publication_validated_pages":"2"}', true, false),
    (6, '{"publication_validated_pages":null}', false, false),
    (7, '{}', true, true),
    (8, '{}', false, false),
    (9, '{"publication_validated_pages":0}', true, false)
), validated_page_jobs AS (
  SELECT j.id, j.dedupe_key, 'succeeded'::text AS state, j.attempts, j.failure_streak,
    j.created_at, j.available_at, j.updated_at, j.lease_until,
    CASE WHEN c.archived THEN '{"kind":"publication","__archived":"synthetic"}'::jsonb
      ELSE j.payload END AS payload,
    CASE WHEN c.archived THEN '{}'::jsonb
      ELSE '{"publication":{"page":3,"complete":true,"guard_version":4}}'::jsonb END AS cursor,
    j.stats || jsonb_build_object('publication_order_verified', true,
      'publication_coverage_status', 'COMPLETE_ORDERED_WINDOW', 'coverage_errors', 0,
      'publication_completed_at', clock.at) || c.validation_stats AS stats
  FROM fixture_jobs j JOIN validated_page_cases c ON c.id = j.id CROSS JOIN fixture_clock clock
), validated_page_report AS (
${reportAt('(SELECT at FROM fixture_clock)').replaceAll('fixture_jobs', 'validated_page_jobs')}
), terminal_cases(id, saved_cursor, archive_marker, expected) AS (
  VALUES
    (1, '{"publication":{"page":null,"complete":true}}'::jsonb, '{}'::jsonb, true),
    (2, '{"publication":{"page":3,"complete":true}}', '{}', true),
    (3, '{"publication":{"page":3,"complete":false}}', '{}', false),
    (4, '{"publication":{"page":3,"complete":true,"pending":{"index":4}}}', '{}', false),
    (5, '{}', '{}', false),
    (6, '{}', '{"__archived":"synthetic"}', true),
    (7, '{"publication":{"page":3}}', '{"__archived":"synthetic"}', false),
    (8, '{}', '{"__archived":null}', false),
    (9, '{"publication":{"complete":true}}', '{}', false),
    (10, '{}', '{"__archived":"  "}', false)
), terminal_jobs AS (
  SELECT j.id, j.dedupe_key, 'succeeded'::text AS state, j.attempts, j.failure_streak,
    j.created_at, j.available_at, j.updated_at, j.lease_until,
    j.payload || c.archive_marker AS payload, c.saved_cursor AS cursor,
    j.stats || '{"publication_pages":2,"records_scanned":20,"publication_order_verified":true,
      "publication_coverage_status":"COMPLETE_ORDERED_WINDOW","coverage_errors":0}'::jsonb
      || jsonb_build_object('publication_completed_at', clock.at) AS stats
  FROM fixture_jobs j JOIN terminal_cases c ON c.id = j.id CROSS JOIN fixture_clock clock
), terminal_report AS (
${reportAt('(SELECT at FROM fixture_clock)').replaceAll('fixture_jobs', 'terminal_jobs')}
), receipt_time_cases(job_id, completed_at, expected_verified) AS (
  VALUES
    (1, '2026-12-03T19:29:59Z', false),
    (2, '2026-12-05T12:00:01Z', false),
    (3, '2026-12-05T12:00:00Z', true)
), receipt_time_jobs AS (
  SELECT j.id, j.dedupe_key, j.state, j.attempts, j.failure_streak, j.created_at,
    j.available_at, j.updated_at, j.lease_until, j.payload, j.cursor,
    j.stats || jsonb_build_object('publication_completed_at', c.completed_at) AS stats
  FROM fixture_jobs j JOIN receipt_time_cases c ON c.job_id = j.id
), receipt_times AS (
${reportAt('(SELECT at FROM fixture_clock)').replaceAll('fixture_jobs', 'receipt_time_jobs')}
), window_cases(id, archived, keep_request, start_offset, bad_start, expected) AS (
  VALUES
    (1, false, true, interval '-26 hours', NULL::text, true),
    (2, false, true, interval '-25 hours', NULL, false),
    (3, false, true, NULL, NULL, false),
    (4, false, true, NULL, '2026-02-30T00:00:00Z', false),
    (5, true, false, interval '-26 hours', NULL, true),
    (6, true, false, interval '-25 hours', NULL, false),
    (7, false, false, interval '-26 hours', NULL, false),
    (8, false, true, interval '1 minute', NULL, false)
), window_jobs AS (
  SELECT j.id, j.dedupe_key, 'succeeded'::text AS state, j.attempts, j.failure_streak,
    j.created_at, j.available_at, j.updated_at, j.lease_until,
    ('{"kind":"publication"}'::jsonb
      || CASE WHEN c.archived THEN '{"__archived":"synthetic"}'::jsonb ELSE '{}'::jsonb END
      || CASE WHEN c.keep_request THEN jsonb_build_object('window_start', j.created_at +
           CASE WHEN c.id = 8 THEN c.start_offset ELSE interval '-26 hours' END)
         ELSE '{}'::jsonb END) AS payload,
    CASE WHEN c.archived THEN '{}'::jsonb
      ELSE '{"publication":{"page":null,"complete":true}}'::jsonb END AS cursor,
    j.stats || jsonb_build_object('publication_order_verified', true,
      'publication_coverage_status', 'COMPLETE_ORDERED_WINDOW', 'coverage_errors', 0,
      'publication_completed_at', clock.at,
      'publication_window_start', coalesce(to_jsonb(c.bad_start), to_jsonb(j.created_at + c.start_offset))) AS stats
  FROM fixture_jobs j JOIN window_cases c ON c.id=j.id CROSS JOIN fixture_clock clock
), window_report AS (
${reportAt('(SELECT at FROM fixture_clock)').replaceAll('fixture_jobs', 'window_jobs')}
), counter_cases(job_id, stat_patch, patched_cursor, expected_pages, expected_scanned, expected_page, expected_scope) AS (
  VALUES
    (1, '{"publication_pages":"2"}'::jsonb, '{}'::jsonb, NULL::int, 20, NULL::int, 'PROVISIONAL_INVALID_PROGRESS_COUNTERS'),
    (2, '{"records_scanned":2147483648}', '{}', 2, NULL, NULL, 'PROVISIONAL_INVALID_PROGRESS_COUNTERS'),
    (3, '{}', '{"publication":{"page":-1}}', 2, 20, NULL, 'PROVISIONAL_INVALID_PROGRESS_COUNTERS'),
    (4, '{"publication_pages":0,"records_scanned":0}', '{"publication":{"page":null,"complete":true}}', 0, 0, NULL, 'PROVISIONAL_NO_COMPLETED_PAGE'),
    (5, '{"records_scanned":0}', '{"publication":{"page":null,"complete":true}}', 2, 0, NULL, 'PROVISIONAL_PARTIAL_PROGRESS'),
    (6, '{"coverage_errors":0}', '{"publication":{"page":null}}', 2, 20, NULL, 'PROVISIONAL_INVALID_PROGRESS_COUNTERS'),
    (7, '{"publication_order_verified":true}', '{"publication":{"page":null,"complete":"true"}}', 2, 20, NULL, 'PROVISIONAL_INVALID_PROGRESS_COUNTERS'),
    (8, '{"publication_coverage_status":"COMPLETE_ORDERED_WINDOW"}', '{"publication":{"page":null,"complete":true}}', 2, 20, NULL, 'PROVISIONAL_PARTIAL_PROGRESS')
), counter_jobs AS (
  SELECT j.id, j.dedupe_key, CASE WHEN j.id = 8 THEN 'queued' ELSE j.state END AS state,
    j.attempts, j.failure_streak, j.created_at,
    j.available_at, j.updated_at, j.lease_until, j.payload, c.patched_cursor AS cursor,
    j.stats || '{"coverage_errors":0,"publication_completed_at":"2026-12-05T08:00:00Z"}'::jsonb || c.stat_patch AS stats
  FROM fixture_jobs j JOIN counter_cases c ON c.job_id = j.id
), counter_reports AS (
${reportAt('(SELECT at FROM fixture_clock)').replaceAll('fixture_jobs', 'counter_jobs')}
), classification_cases(job_id, error, expected_reason) AS (
  VALUES
    (1, 'TIMEOUT: fixture', 'OFFICIAL_SOURCE_TIMEOUT'),
    (2, 'HTTP_ERROR: HTTP 503: fixture', 'OFFICIAL_SOURCE_HTTP_ERROR'),
    (3, 'ACCESS_RESTRICTED: fixture', 'OFFICIAL_SOURCE_ACCESS_RESTRICTED'),
    (4, 'CSRF_EXPIRED: fixture', 'OFFICIAL_SOURCE_SESSION_REJECTED'),
    (5, 'SOURCE_SCHEMA_CHANGED: fixture', 'OFFICIAL_SOURCE_RESPONSE_INVALID'),
    (6, 'PUBLICATION_SOURCE_EMPTY: fixture', 'OFFICIAL_SOURCE_PAGE_UNVERIFIED'),
    (7, 'PAGINATION_MISMATCH: fixture', 'OFFICIAL_SOURCE_PAGE_UNVERIFIED'),
    (8, 'PAGE_LIMIT_REACHED: fixture', 'WORKER_PAGE_LIMIT_REACHED'),
    (9, 'PUBLICATION_WORKER_ERROR', 'PUBLICATION_WORKER_ERROR'),
    (10, 'lease_expired', 'WORKER_LEASE_EXPIRED'),
    (11, 'NETWORK_ERROR_SUFFIX: private fixture message', 'OTHER_RECORDED_FAILURE'),
    (12, 'SOURCE_UNAVAILABLE: fixture', 'OFFICIAL_SOURCE_UNAVAILABLE'),
    (13, 'INVALID_LISTING: fixture', 'OFFICIAL_SOURCE_RESPONSE_INVALID'),
    (14, 'RATE_LIMITED: HTTP 429: fixture', 'OFFICIAL_SOURCE_RATE_LIMITED')
), classification_failures AS (
  SELECT job_id, 2 AS attempt, at - interval '1 minute' AS recorded_at, at AS retry_at, error
  FROM classification_cases CROSS JOIN fixture_clock
  UNION ALL
  SELECT 12, 3, at - interval '1 hour', at, 'NETWORK_ERROR: older fixture' FROM fixture_clock
  UNION ALL
  SELECT 12, 1, at - interval '1 minute', at + interval '2 hours', 'TIMEOUT: same timestamp' FROM fixture_clock
), no_page_jobs AS (
  SELECT id, dedupe_key, 'queued'::text AS state, attempts, failure_streak, created_at,
    available_at, updated_at, lease_until, payload, '{"publication":{"page":1}}'::jsonb AS cursor,
    stats || '{"publication_pages":0,"records_scanned":0}'::jsonb AS stats
  FROM fixture_jobs
), classified_failures AS (
${reportAt('(SELECT at FROM fixture_clock)').replaceAll('fixture_jobs', 'no_page_jobs').replace('fixture_failures', 'classification_failures')}
), before_enqueue AS (
${reportAt("(SELECT at - interval '16 hours 31 minutes' FROM fixture_clock)")}
), at_enqueue AS (
${reportAt("(SELECT at - interval '16 hours 30 minutes' FROM fixture_clock)")}
), candidate_cases(job_id, state, mode, saved_pages, eligible_for, idle_for, expected_rank) AS (
  VALUES
    (1, 'queued', 'daily_head', '2'::jsonb, interval '4 hours', interval '6 hours', 2::bigint),
    (2, 'queued', 'daily_head', '3', interval '8 hours', interval '5 hours', 3),
    (3, 'queued', 'daily_head', '1', interval '10 hours', interval '5 hours', 4),
    (4, 'queued', 'daily_head', '2', interval '3 hours 59 minutes 59 seconds', interval '6 hours', NULL),
    (5, 'queued', 'daily_head', '0', interval '5 hours', interval '6 hours', NULL),
    (6, 'queued', 'daily_head', '2', interval '-30 minutes', interval '6 hours', NULL),
    (7, 'running', 'daily_head', '2', interval '10 hours', interval '6 hours', NULL),
    (8, 'queued', 'other', '2', interval '10 hours', interval '6 hours', NULL),
    (9, 'queued', 'daily_head', '"2"', interval '4 hours', interval '4 hours', NULL),
    (10, 'queued', 'daily_head', '2147483648', interval '4 hours', interval '4 hours', NULL),
    (11, 'queued', 'daily_head', '1.5', interval '4 hours', interval '4 hours', NULL)
), candidate_jobs AS (
  SELECT j.id, j.dedupe_key, c.state, j.attempts, j.failure_streak, j.created_at,
    clock.at - c.eligible_for AS available_at, clock.at - c.idle_for AS updated_at,
    j.lease_until,
    j.payload || jsonb_build_object('coverage_mode', c.mode) AS payload, j.cursor,
    j.stats || jsonb_build_object('publication_pages', c.saved_pages) AS stats
  FROM fixture_jobs j JOIN candidate_cases c ON c.job_id = j.id CROSS JOIN fixture_clock clock
  UNION ALL
  SELECT 20, 'publication-head:' || to_char(day - 20, 'YYYY-MM-DD'), 'queued', 9, 1,
    (day - 20 + time '01:00') AT TIME ZONE 'Asia/Kolkata',
    at - interval '6 hours', at - interval '7 hours', NULL::timestamptz,
    '{"kind":"publication","coverage_mode":"daily_head"}'::jsonb,
    '{"publication":{"page":8}}'::jsonb, '{"publication_pages":7,"records_scanned":70}'::jsonb
  FROM fixture_clock CROSS JOIN fixture_day
), candidate_report AS (
${reportAt('(SELECT at FROM fixture_clock)').replaceAll('fixture_jobs', 'candidate_jobs')}
), second_turn_cases(id, age, idle, due_for, attempts, failures, cursor, stats, expected_basis, expected_rank) AS (
  VALUES
    (1,interval '26 hours',interval '7 hours',interval '4 hours',0,0,'{}'::jsonb,'{}'::jsonb,'AGED_FIRST_ATTEMPT',2),
    (2,interval '40 hours',interval '8 hours',interval '5 hours',2,1,'{"publication":{"page":3}}','{"publication_pages":2}','OVERDUE_CONTINUATION',1),
    (3,interval '25 hours 59 minutes',interval '9 hours',interval '6 hours',0,0,'{}','{}',NULL,NULL),
    (4,interval '27 hours',interval '9 hours',interval '3 hours 59 minutes',0,0,'{}','{}',NULL,NULL),
    (5,interval '27 hours',interval '9 hours',interval '-5 minutes',0,0,'{}','{}',NULL,NULL),
    (6,interval '27 hours',interval '9 hours',interval '6 hours',1,0,'{}','{}',NULL,NULL),
    (7,interval '27 hours',interval '9 hours',interval '6 hours',0,1,'{}','{}',NULL,NULL),
    (8,interval '27 hours',interval '9 hours',interval '6 hours',0,0,'{"publication":{"page":1}}','{}',NULL,NULL),
    (9,interval '27 hours',interval '9 hours',interval '6 hours',0,0,'{}','{"records_scanned":1}',NULL,NULL),
    (10,interval '27 hours',interval '9 hours',interval '6 hours',0,0,'{}','{"publication_pages":"0"}',NULL,NULL)
), second_turn_jobs AS (
  SELECT j.id,j.dedupe_key,'queued'::text AS state,c.attempts,c.failures AS failure_streak,
    clock.at - c.age AS created_at,clock.at - c.due_for AS available_at,clock.at - c.idle AS updated_at,
    j.lease_until,c.cursor,c.stats,'{"kind":"publication","coverage_mode":"daily_head"}'::jsonb AS payload
  FROM fixture_jobs j JOIN second_turn_cases c ON c.id=j.id CROSS JOIN fixture_clock clock
), second_turn_report AS (
${reportAt('(SELECT at FROM fixture_clock)').replaceAll('fixture_jobs', 'second_turn_jobs')}
), first_attempt_cases(job_id, state, page, has_contact, lease_offset, expected_scope, expected_retry) AS (
  VALUES
    (9, 'running', 1, false, interval '1 minute', 'FIRST_ATTEMPT_CLAIMED', 'RUNNING_LEASE_ACTIVE'),
    (10, 'running', 1, false, interval '0', 'SOURCE_GAP_NO_COMPLETED_PAGE', 'RUNNING_LEASE_EXPIRED'),
    (11, 'queued', 1, false, interval '1 minute', 'AWAITING_FIRST_ATTEMPT', 'ELIGIBLE_WAIT_UNDER_4H'),
    (12, 'running', 1, true, NULL, 'PROVISIONAL_NO_COMPLETED_PAGE', 'RUNNING_LEASE_UNAVAILABLE'),
    (13, 'running', 2, false, interval '-1 minute', 'PROVISIONAL_NO_COMPLETED_PAGE', 'RUNNING_LEASE_EXPIRED')
), first_attempt_jobs AS (
  SELECT j.id, j.dedupe_key, c.state, 0 AS attempts, 0 AS failure_streak,
    j.created_at, j.available_at, j.updated_at, clock.at + c.lease_offset AS lease_until, j.payload,
    jsonb_build_object('publication', jsonb_build_object('page', c.page)) AS cursor,
    jsonb_build_object('publication_pages', 0, 'records_scanned', 0)
      || CASE WHEN c.has_contact THEN jsonb_build_object('last_gem_contact', clock.at)
        ELSE '{}'::jsonb END AS stats
  FROM fixture_jobs j JOIN first_attempt_cases c ON c.job_id = j.id CROSS JOIN fixture_clock clock
), first_attempt_report AS (
${reportAt('(SELECT at FROM fixture_clock)').replaceAll('fixture_jobs', 'first_attempt_jobs')}
), fresh_head_cases(id, state, age, available_offset, kind, mode, cursor, expected) AS (
  VALUES
    (1,'queued',interval '25 hours 59 minutes',interval '0','publication','daily_head','{}'::jsonb,'ELIGIBLE_FRESH_DAILY_HEAD'),
    (2,'queued',interval '26 hours',interval '0','publication','daily_head','{}','OUTSIDE_FRESH_DAILY_HEAD_WINDOW'),
    (3,'queued',interval '3 days',interval '0','publication','daily_head','{}','OUTSIDE_FRESH_DAILY_HEAD_WINDOW'),
    (4,'queued',interval '25 hours',interval '1 second','publication','daily_head','{}',NULL),
    (5,'queued',interval '25 hours',interval '0','publication','daily_head','{"publication":{"page":1}}',NULL),
    (6,'queued',interval '25 hours',interval '0','publication_recovery','daily_head','{}',NULL),
    (7,'running',interval '25 hours',interval '0','publication','daily_head','{}',NULL),
    (8,'queued',interval '25 hours',interval '0','publication','other','{}',NULL)
), fresh_head_jobs AS (
  SELECT j.id,j.dedupe_key,c.state,0 AS attempts,0 AS failure_streak,
    clock.at - c.age AS created_at,clock.at + c.available_offset AS available_at,
    j.updated_at,j.lease_until,c.cursor,'{}'::jsonb AS stats,
    jsonb_build_object('kind',c.kind,'coverage_mode',c.mode) AS payload
  FROM fixture_jobs j JOIN fresh_head_cases c ON c.id=j.id CROSS JOIN fixture_clock clock
), fresh_head_report AS (
${reportAt('(SELECT at FROM fixture_clock)').replaceAll('fixture_jobs', 'fresh_head_jobs')}
), daily_recovery_jobs AS (
  SELECT j.id, j.dedupe_key, j.state, j.attempts, j.failure_streak,
    j.created_at, j.available_at, j.updated_at, j.lease_until, j.cursor, j.stats,
    j.payload || jsonb_build_object(
      'kind', CASE WHEN j.id = 11 THEN 'document' ELSE 'publication_recovery' END,
      'original_kind', 'publication', 'coverage_mode', 'daily_head'
    ) AS payload
  FROM fixture_jobs j WHERE j.id IN (1, 9, 11)
  UNION ALL
  SELECT j.id + 100, 'publication-head:' || to_char(day - 20 - j.id, 'YYYY-MM-DD'),
    j.state, j.attempts, j.failure_streak, j.created_at, j.available_at, j.updated_at, j.lease_until,
    j.cursor, j.stats, j.payload || '{"kind":"publication_recovery"}'::jsonb
  FROM fixture_jobs j CROSS JOIN fixture_day WHERE j.id IN (1, 9)
), daily_recovery_report AS (
${reportAt('(SELECT at FROM fixture_clock)').replaceAll('fixture_jobs', 'daily_recovery_jobs')}
), extended_recovery_report AS (
${reportAt('(SELECT at FROM fixture_clock)').replaceAll('fixture_jobs', 'daily_recovery_jobs')
  .replace('false AS include_older_recovery', 'true AS include_older_recovery')}
), capacity_reports AS (
  SELECT 1 AS scenario, r.* FROM (${capacityReportAt(484999999)}) r
  UNION ALL
  SELECT 2 AS scenario, r.* FROM (${capacityReportAt(485000000)}) r
  UNION ALL
  SELECT 3 AS scenario, r.* FROM (${capacityReportAt(485000001)}) r
), checks AS (
  SELECT (a.verified_ordered_window IS NOT DISTINCT FROM c.expected AND
    a.evidence_scope IS NOT DISTINCT FROM (CASE WHEN c.expected THEN 'VERIFIED_COMPLETE_ORDERED_WINDOW'
      WHEN c.pages > 0 THEN 'PROVISIONAL_PARTIAL_PROGRESS'
      WHEN c.id = 13 THEN 'AWAITING_FIRST_ATTEMPT'
      WHEN c.id IN (10, 14) THEN 'SOURCE_GAP_NO_COMPLETED_PAGE'
      ELSE 'PROVISIONAL_NO_COMPLETED_PAGE' END) AND
    a.next_page IS NOT DISTINCT FROM (CASE WHEN c.state = 'succeeded' OR c.id IN (13, 14)
      THEN NULL WHEN c.pages = 0 THEN 1 ELSE 3 END) AND
    a.source_gap_reason IS NOT DISTINCT FROM (CASE WHEN c.id IN (10, 14) THEN 'OFFICIAL_SOURCE_NETWORK_ERROR' END) AND
    a.last_listing_contact_at IS NOT DISTINCT FROM (CASE
      WHEN c.id = 9 THEN timestamptz '2026-12-05 11:59:00+00'
      WHEN c.id = 10 THEN timestamptz '2026-12-05 11:57:00+00' END) AND
    a.retry_status IS NOT DISTINCT FROM (CASE
      WHEN c.expected THEN 'COMPLETE_NO_RETRY'
      WHEN c.state <> 'queued' THEN 'NOT_QUEUED'
      WHEN c.id = 9 THEN 'ELIGIBLE_WAIT_OVER_4H'
      WHEN c.id = 10 THEN 'BACKOFF_ACTIVE'
      ELSE 'ELIGIBLE_WAIT_UNDER_4H' END) AND
    a.eligible_wait_seconds IS NOT DISTINCT FROM (CASE
      WHEN c.state = 'queued' AND c.id = 9 THEN 18000::bigint
      WHEN c.state = 'queued' AND c.id = 11 THEN 7200::bigint
      WHEN c.state = 'queued' AND c.id IN (12, 13, 14) THEN 0::bigint
      ELSE NULL::bigint END)
  ) AS passed
  FROM cases c CROSS JOIN fixture_day LEFT JOIN actual a ON a.publication_day = day - c.id
  UNION ALL
  SELECT a.queue_state = 'succeeded' AND a.evidence_scope = 'PROVISIONAL_LEGACY_CHECKPOINT'
    AND NOT a.verified_ordered_window AND a.verified_receipt_completed_at IS NULL
  FROM fixture_day LEFT JOIN legacy_receipt_report a ON a.publication_day = day - 1
  UNION ALL
  SELECT a.queue_state = 'succeeded'
    AND a.verified_ordered_window IS NOT DISTINCT FROM c.expected
    AND (a.verified_receipt_completed_at IS NOT NULL) = c.expected
    AND a.evidence_scope = CASE WHEN c.expected THEN 'VERIFIED_COMPLETE_ORDERED_WINDOW'
      ELSE 'PROVISIONAL_LEGACY_CHECKPOINT' END
  FROM validated_page_cases c CROSS JOIN fixture_day
  LEFT JOIN validated_page_report a ON a.publication_day = day - c.id
  UNION ALL
  SELECT a.queue_state = 'succeeded'
    AND a.verified_ordered_window IS NOT DISTINCT FROM c.expected
    AND (a.verified_receipt_completed_at IS NOT NULL) = c.expected
    AND a.evidence_scope = CASE WHEN c.expected THEN 'VERIFIED_COMPLETE_ORDERED_WINDOW'
      ELSE 'PROVISIONAL_INCOMPLETE_CHECKPOINT' END
  FROM terminal_cases c CROSS JOIN fixture_day
  LEFT JOIN terminal_report a ON a.publication_day = day - c.id
  UNION ALL
  SELECT count(*) = 1 AND bool_and(evidence_scope = 'DAILY_JOB_RECORD_MISSING'
    AND retry_status = 'NO_JOB_RECORD' AND NOT verified_ordered_window
    AND queue_state IS NULL AND attempts IS NULL AND completed_pages IS NULL
    AND records_scanned IS NULL AND source_gap_reason IS NULL)
  FROM actual CROSS JOIN fixture_day WHERE publication_day = day
  UNION ALL
  SELECT count(*) = 14 AND count(*) FILTER (WHERE publication_day = day) = 0
  FROM before_enqueue CROSS JOIN fixture_day
  UNION ALL
  SELECT count(*) = 15 AND count(*) FILTER (
    WHERE publication_day = day AND evidence_scope = 'DAILY_JOB_RECORD_MISSING') = 1
  FROM at_enqueue CROSS JOIN fixture_day
  UNION ALL
  SELECT a.source_gap_reason IS NOT DISTINCT FROM c.expected_reason
    AND NOT a.verified_ordered_window
    AND a.evidence_scope IS NOT DISTINCT FROM (CASE
      WHEN c.job_id IN (8, 9, 10) THEN 'WORKER_GAP_NO_COMPLETED_PAGE'
      WHEN c.job_id = 11 THEN 'PROVISIONAL_NO_COMPLETED_PAGE'
      ELSE 'SOURCE_GAP_NO_COMPLETED_PAGE' END)
  FROM classification_cases c CROSS JOIN fixture_day
  LEFT JOIN classified_failures a ON a.publication_day = day - c.job_id
  UNION ALL
  SELECT a.last_failure_at IS NOT DISTINCT FROM clock.at - interval '1 minute'
    AND a.retry_at IS NOT DISTINCT FROM clock.at
  FROM fixture_day CROSS JOIN fixture_clock clock
  LEFT JOIN classified_failures a ON a.publication_day = day - 12
  UNION ALL
  SELECT a.verified_ordered_window IS NOT DISTINCT FROM c.expected_verified
    AND a.evidence_scope IS NOT DISTINCT FROM (CASE WHEN c.expected_verified
      THEN 'VERIFIED_COMPLETE_ORDERED_WINDOW' ELSE 'PROVISIONAL_PARTIAL_PROGRESS' END)
  FROM receipt_time_cases c CROSS JOIN fixture_day
  LEFT JOIN receipt_times a ON a.publication_day = day - c.job_id
  UNION ALL
  SELECT a.verified_ordered_window IS NOT DISTINCT FROM c.expected
    AND a.verified_window_start IS NOT DISTINCT FROM
      (CASE WHEN c.expected THEN j.created_at + c.start_offset END)
    AND a.verified_receipt_completed_at IS NOT DISTINCT FROM (CASE WHEN c.expected THEN clock.at END)
  FROM window_cases c JOIN fixture_jobs j ON j.id = c.id CROSS JOIN fixture_day CROSS JOIN fixture_clock clock
  LEFT JOIN window_report a ON a.publication_day = day - c.id
  UNION ALL
  SELECT NOT a.verified_ordered_window
    AND a.completed_pages IS NOT DISTINCT FROM c.expected_pages
    AND a.records_scanned IS NOT DISTINCT FROM c.expected_scanned
    AND a.next_page IS NOT DISTINCT FROM c.expected_page
    AND a.evidence_scope IS NOT DISTINCT FROM c.expected_scope
  FROM counter_cases c CROSS JOIN fixture_day
  LEFT JOIN counter_reports a ON a.publication_day = day - c.job_id
  UNION ALL
  SELECT a.candidate_continuation_rank IS NOT DISTINCT FROM c.expected_rank
    AND NOT a.verified_ordered_window
    AND (c.job_id NOT IN (9, 10, 11) OR a.evidence_scope = 'PROVISIONAL_INVALID_PROGRESS_COUNTERS')
  FROM candidate_cases c CROSS JOIN fixture_day
  LEFT JOIN candidate_report a ON a.publication_day = day - c.job_id
  UNION ALL
  SELECT count(*) = 0 FROM candidate_report CROSS JOIN fixture_day WHERE publication_day = day - 20
  UNION ALL
  SELECT a.candidate_second_turn_basis IS NOT DISTINCT FROM c.expected_basis
    AND a.candidate_second_turn_rank IS NOT DISTINCT FROM c.expected_rank
    AND a.candidate_continuation_rank IS NOT DISTINCT FROM
      (CASE WHEN c.expected_basis = 'OVERDUE_CONTINUATION' THEN 1 END)
    AND NOT a.verified_ordered_window
  FROM second_turn_cases c CROSS JOIN fixture_day
  LEFT JOIN second_turn_report a ON a.publication_day = day - c.id
  UNION ALL
  SELECT a.evidence_scope IS NOT DISTINCT FROM c.expected_scope AND NOT a.verified_ordered_window
    AND a.retry_status IS NOT DISTINCT FROM c.expected_retry
    AND a.worker_lease_until IS NOT DISTINCT FROM (CASE WHEN c.state = 'running' THEN clock.at + c.lease_offset END)
  FROM first_attempt_cases c CROSS JOIN fixture_day CROSS JOIN fixture_clock clock
  LEFT JOIN first_attempt_report a ON a.publication_day = day - c.job_id
  UNION ALL
  SELECT a.fresh_daily_head_priority IS NOT DISTINCT FROM c.expected
    AND NOT a.verified_ordered_window
    AND (c.id NOT IN (1,2,3) OR a.evidence_scope = 'AWAITING_FIRST_ATTEMPT')
  FROM fresh_head_cases c CROSS JOIN fixture_day
  JOIN fresh_head_report a ON a.publication_day = day - c.id
  UNION ALL
  SELECT a.completed_pages = 2 AND a.next_page = 3 AND a.retry_status = 'ELIGIBLE_WAIT_OVER_4H'
    AND a.candidate_continuation_rank IS NULL AND a.evidence_scope = 'PROVISIONAL_PARTIAL_PROGRESS'
    AND a.publication_job_kind = 'publication_recovery'
  FROM fixture_day LEFT JOIN daily_recovery_report a ON a.publication_day = day - 9
  UNION ALL
  SELECT NOT a.verified_ordered_window AND a.queue_state = 'succeeded'
    AND a.evidence_scope = 'PROVISIONAL_PARTIAL_PROGRESS' AND a.completed_pages = 2
  FROM fixture_day LEFT JOIN daily_recovery_report a ON a.publication_day = day - 1
  UNION ALL
  SELECT a.evidence_scope = 'DAILY_JOB_RECORD_MISSING'
  FROM fixture_day LEFT JOIN daily_recovery_report a ON a.publication_day = day - 11
  UNION ALL
  SELECT count(*) = 0 FROM fixture_day CROSS JOIN daily_recovery_report a
  WHERE a.publication_day IN (day - 21, day - 29)
  UNION ALL
  SELECT a.queue_state = 'queued' AND a.completed_pages = 2 AND a.next_page = 3
    AND a.retry_status = 'ELIGIBLE_WAIT_OVER_4H' AND NOT a.verified_ordered_window
  FROM fixture_day LEFT JOIN extended_recovery_report a ON a.publication_day = day - 29
  UNION ALL
  SELECT count(*) = 1 AND count(*) FILTER (WHERE a.publication_day = day - 29) = 1
  FROM fixture_day CROSS JOIN extended_recovery_report a WHERE a.publication_day < day - 14
  UNION ALL
  SELECT count(*) = 15 FROM fixture_day CROSS JOIN extended_recovery_report a WHERE a.publication_day >= day - 14
  UNION ALL
  SELECT count(*) = 15
    AND bool_and(a.native_pump_guard_reached IS NOT DISTINCT FROM (a.scenario > 1))
    AND bool_and(a.native_pump_headroom_bytes IS NOT DISTINCT FROM
      (CASE WHEN a.scenario = 1 THEN 1::bigint ELSE 0::bigint END))
    AND count(*) FILTER (WHERE a.publication_day = day - 9
      AND a.retry_status = 'ELIGIBLE_WAIT_OVER_4H' AND a.evidence_scope = 'PROVISIONAL_PARTIAL_PROGRESS') = 1
    AND count(*) FILTER (WHERE a.publication_day = day - 10
      AND a.retry_status = 'BACKOFF_ACTIVE' AND a.source_gap_reason = 'OFFICIAL_SOURCE_NETWORK_ERROR') = 1
    AND count(*) FILTER (WHERE a.verified_ordered_window) = 1
  FROM capacity_reports a CROSS JOIN fixture_day GROUP BY a.scenario
)
SELECT count(*) AS cases_checked, count(*) FILTER (WHERE passed) AS passed,
  1 / (bool_and(passed)::int) AS all_passed FROM checks;
`);
