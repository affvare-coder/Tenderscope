import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const sql = readFileSync(new URL('../ops/acceptance/publication-recovery-evidence.sql', import.meta.url), 'utf8');

test('publication evidence requires the explicit complete ordered-window receipt', () => {
  assert.match(sql, /state = 'succeeded'[\s\S]*coverage_status = 'COMPLETE_ORDERED_WINDOW'[\s\S]*order_preserved/);
  assert.match(sql, /pg_input_is_valid\(j\.completed_at, 'timestamp with time zone'\)/);
  assert.match(sql, /j\.coverage_errors = '0'::jsonb/);
  assert.match(sql, /\) IS TRUE AS verified_ordered_window/);
  assert.match(sql, /j\.verified_ordered_window,\s*CASE\s*WHEN j\.verified_ordered_window THEN 'VERIFIED_COMPLETE_ORDERED_WINDOW'/);
  assert.match(sql, /PROVISIONAL_PARTIAL_PROGRESS/);
  assert.match(sql, /SOURCE_GAP_NO_COMPLETED_PAGE/);
  assert.doesNotMatch(sql, /completed_pages > 0[\s\S]{0,80}VERIFIED_COMPLETE_ORDERED_WINDOW/);
});

test('publication evidence is read-only and excludes reusable source state', () => {
  const finalProjection = sql.slice(sql.lastIndexOf('\nSELECT\n'));
  assert.match(sql, /^\s*--[\s\S]*WITH publication_jobs AS/i);
  assert.doesNotMatch(sql, /\b(?:insert|update|delete|truncate|drop|alter|create|grant|revoke)\b/i);
  assert.doesNotMatch(finalProjection, /\b(?:payload|cursor|session|cookies)\b/i);
  assert.doesNotMatch(sql, /f\.error\s+AS/i);
  assert.match(sql, /source_gap_reason/);
});
