import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const script = fileURLToPath(new URL('../ops/acceptance/fresh-boq-readiness-evidence.mjs', import.meta.url));

test('fresh BOQ evidence is read-only, redacted and never equates row availability with Complete', () => {
  const result = spawnSync(process.execPath, [script, 'GEM/2026/B/8353993'], {encoding: 'utf8'});
  assert.equal(result.status, 0, result.stderr);
  const sql = result.stdout;
  assert.match(sql, /bid_pack_source\(t\.id, false\)/);
  assert.match(sql, /bid_pack_reviewed_source\(t\.id, false\)/);
  assert.match(sql, /bid_pack_extracted_source\(t\.id, false\)/);
  assert.match(sql, /public\.representation_sources\(t\.id\)/);
  assert.match(sql, /PROVISIONAL_SOURCE_RESPONSE_UNAVAILABLE/);
  assert.match(sql, /PROVISIONAL_EXPECTED_COUNT_INVALID/);
  assert.match(sql, /PROVISIONAL_EXPECTED_SOURCE_UNMATCHED/);
  assert.match(sql, /item_source_match_rows <> item_rows THEN 'PROVISIONAL_ITEM_SOURCE_UNMATCHED'/);
  assert.match(sql, /matched_certified_rows <> certified_rows THEN 'PROVISIONAL_CERTIFIED_EVIDENCE_UNMATCHED'/);
  assert.match(sql, /PROVISIONAL_NO_CERTIFIED_ROWS/);
  assert.match(sql, /CERTIFICATION_REPORTED_FINAL_GATES_REQUIRED/);
  assert.doesNotMatch(sql, /\b(?:insert|update|delete|truncate|drop|alter|create|grant|revoke)\b/i);
  const output = sql.slice(sql.lastIndexOf('\nSELECT\n'));
  assert.match(output, /\battachment_availability,/);
  assert.match(output, /\bboq_attachment_availability,/);
  assert.doesNotMatch(output, /(?:specification|source_url|official_url|content_hash|s\.data)/i);
  assert.doesNotMatch(sql, /'COMPLETE'/);
});

test('fresh BOQ evidence rejects arbitrary SQL and malformed bid numbers', () => {
  for (const input of ['', '8353993', "GEM/2026/B/8353993'; select 1; --", 'GEM/26/B/1']) {
    const result = spawnSync(process.execPath, [script, input], {encoding: 'utf8'});
    assert.equal(result.status, 2);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /canonical GeM bid number/);
  }
});
