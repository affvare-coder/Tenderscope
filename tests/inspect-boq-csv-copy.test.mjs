import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtempSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';

const script = fileURLToPath(new URL('../ops/acceptance/inspect-boq-csv-copy.mjs', import.meta.url));
const url = 'https://mkp.gem.gov.in/uploaded_documents/BoqLineItemsDocument/example.csv';
const header = 'Item Number,Item Title,Item Description,Item Quantity,Unit of Measure\r\n';
const csv = header + '1,"Material, pack","line 1\nline 2",2,each\r\n2,Tool,Description,1,each';

function inspect(bytes, options = {}) {
  const path = join(mkdtempSync(join(tmpdir(), 'tenderscope-boq-copy-')), 'fixture.csv');
  writeFileSync(path, bytes);
  return spawnSync(process.execPath, [script, options.url ?? url, path, ...(options.args ?? [])], {encoding: 'utf8'});
}

test('counts quoted multiline records from an unpinned copy and leaves it provisional', () => {
  const r = inspect(csv);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout), {
    status: 'PROVISIONAL_COPY_ONLY',
    bytes: Buffer.byteLength(csv),
    sha256: createHash('sha256').update(csv).digest('hex'),
    schedule_count: 2,
  });
});

test('checks against the known digest and suppresses the count when the bytes differ', () => {
  const sha = createHash('sha256').update(csv).digest('hex');
  const matched = inspect(csv, {args: [sha.toUpperCase()]});
  assert.equal(matched.status, 0);
  assert.equal(JSON.parse(matched.stdout).status, 'HASH_MATCHED_COUNT_REVIEW_REQUIRED');
  const mismatch = inspect(csv + '\n', {args: [sha]});
  assert.equal(mismatch.status, 1);
  assert.equal(JSON.parse(mismatch.stdout).status, 'SOURCE_HASH_MISMATCH');
  assert.equal(JSON.parse(mismatch.stdout).schedule_count, null);
});

test('rejects broken numbering, non-CSV body and invalid UTF-8', () => {
  for (const bytes of [csv.replace('2,Tool', '3,Tool'), '<html>File unavailable</html>', Buffer.from([0xff])]) {
    const r = inspect(bytes);
    assert.equal(r.status, 1);
    assert.equal(JSON.parse(r.stdout).status, 'BOQ_RECORD_COUNT_UNRESOLVED');
  }
});

test('keeps an ambiguous CSV unresolved even when the source digest matches', () => {
  const bytes = 'Item Number,Serial No,Item Title,Item Quantity\n1,99,Drug,2';
  const sha = createHash('sha256').update(bytes).digest('hex');
  const r = inspect(bytes, {args: [sha]});
  assert.equal(r.status, 1, r.stderr);
  assert.equal(JSON.parse(r.stdout).status, 'BOQ_RECORD_COUNT_UNRESOLVED');
  assert.equal(JSON.parse(r.stdout).schedule_count, null);
});

test('rejects unrelated sources and inputs above the bounded worker limit', () => {
  for (const candidate of ['https://example.org/file.csv', 'http://mkp.gem.gov.in/file.csv',
    'https://mkp.gem.gov.in/link?filename=file.csv']) {
    const r = inspect(csv, {url: candidate});
    assert.equal(r.status, 2);
    assert.equal(r.stdout, '');
  }
  const oversized = inspect(Buffer.alloc(7_000_001));
  assert.equal(oversized.status, 1);
  assert.equal(oversized.stderr.trim(), 'boq_copy_too_large');
});
