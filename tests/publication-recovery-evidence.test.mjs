import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const sql = readFileSync(new URL('../ops/acceptance/publication-recovery-evidence.sql', import.meta.url), 'utf8');

test('publication evidence requires the explicit complete ordered-window receipt', () => {
  assert.match(sql, /state = 'succeeded'[\s\S]*coverage_status = 'COMPLETE_ORDERED_WINDOW'[\s\S]*order_preserved/);
  assert.match(sql, /pg_input_is_valid\(j\.stats ->> 'publication_completed_at', 'timestamp with time zone'\)/);
  assert.match(sql, /j\.completed_at BETWEEN j\.created_at AND statement_timestamp\(\)/);
  assert.match(sql, /j\.coverage_errors = '0'::jsonb/);
  assert.match(sql, /\) IS TRUE AS verified_ordered_window/);
  assert.match(sql, /raw\.page = 'null'::jsonb\s+AND \(j\.cursor #> '\{publication,complete\}'\) IS NOT DISTINCT FROM 'true'::jsonb/);
  assert.match(sql, /COALESCE\(j\.verified_ordered_window, false\) AS verified_ordered_window/);
  assert.match(sql, /WHEN j\.verified_ordered_window THEN 'VERIFIED_COMPLETE_ORDERED_WINDOW'/);
  assert.match(sql, /PROVISIONAL_PARTIAL_PROGRESS/);
  assert.match(sql, /WHEN starts_with\(f\.source_gap_reason, 'OFFICIAL_SOURCE_'\) THEN 'SOURCE_GAP_NO_COMPLETED_PAGE'/);
  assert.match(sql, /WHEN f\.source_gap_reason IN \('WORKER_PAGE_LIMIT_REACHED', 'PUBLICATION_WORKER_ERROR', 'WORKER_LEASE_EXPIRED'\)\s+THEN 'WORKER_GAP_NO_COMPLETED_PAGE'/);
  assert.match(sql, /ELSE 'PROVISIONAL_NO_COMPLETED_PAGE'/);
  assert.doesNotMatch(sql, /completed_pages > 0[\s\S]{0,80}VERIFIED_COMPLETE_ORDERED_WINDOW/);
});

test('publication evidence separates retry liveness from source coverage', () => {
  assert.match(sql, /WHEN j\.verified_ordered_window THEN 'COMPLETE_NO_RETRY'/);
  assert.match(sql, /WHEN j\.available_at > statement_timestamp\(\) THEN 'BACKOFF_ACTIVE'/);
  assert.match(sql, /j\.available_at <= statement_timestamp\(\) - interval '4 hours'[\s\S]*'ELIGIBLE_WAIT_OVER_4H'/);
  assert.match(sql, /ELIGIBLE_WAIT_UNDER_4H/);
  assert.match(sql, /AS eligible_wait_seconds/);
  assert.doesNotMatch(sql, /eligible_wait_seconds[\s\S]{0,120}(?:VERIFIED_COMPLETE_ORDERED_WINDOW|PROVISIONAL_PARTIAL_PROGRESS)/);
  assert.match(sql, /WHEN j\.id IS NULL THEN 'DAILY_JOB_RECORD_MISSING'/);
  assert.match(sql, /WHEN j\.id IS NULL THEN 'NO_JOB_RECORD'/);
  assert.match(sql, /WHEN j\.lease_until > statement_timestamp\(\) THEN 'RUNNING_LEASE_ACTIVE'/);
  assert.match(sql, /j\.state IN \('queued', 'running'\) AND j\.attempts = 0 AND j\.failure_streak = 0/);
  assert.match(sql, /AND j\.last_listing_contact_at IS NULL AND f\.job_id IS NULL\s+THEN CASE WHEN j\.state = 'running' THEN 'FIRST_ATTEMPT_CLAIMED' ELSE 'AWAITING_FIRST_ATTEMPT' END/);
});

test('publication evidence is read-only and excludes reusable source state', () => {
  const finalProjection = sql.slice(sql.lastIndexOf('\nSELECT\n'));
  assert.match(sql, /^\s*--[\s\S]*WITH report_options AS/i);
  assert.doesNotMatch(sql, /\b(?:insert|update|delete|truncate|drop|alter|create|grant|revoke)\b/i);
  assert.doesNotMatch(finalProjection, /\b(?:payload|cursor|session|cookies)\b/i);
  assert.doesNotMatch(finalProjection, /\blease_token\b/i);
  assert.doesNotMatch(sql, /f\.error\s+AS/i);
  assert.match(sql, /source_gap_reason/);
});
