import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtempSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
import {verifyJobArchive} from '../ops/acceptance/archived-document-cohort/verify-job-archive.mjs';

const ids = ['00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002'];
const archive = {version: 1, scope: 'jobs', ids, data: ids.map(id => ({id, payload: {note: 'fixture डेटा'}}))};

function fixture(body = JSON.stringify(archive)) {
  const compressed = gzipSync(body);
  const sha256 = createHash('sha256').update(body).digest('hex');
  const receipt = {scope: 'jobs', ids, sha256, object_key: `jobs/${sha256}.json.gz`, compressed_bytes: compressed.length};
  return {compressed, receipt, restoredBytes: Buffer.byteLength(body)};
}

test('rehearses a job archive with receipt IDs in either order and returns aggregate counts', () => {
  const {compressed, receipt, restoredBytes} = fixture();
  assert.deepEqual(verifyJobArchive(compressed, {...receipt, ids: [...ids].reverse()}), {
    status: 'verified_job_archive', jobs: 2, compressedBytes: compressed.length, restoredBytes,
  });
});

test('requires a job receipt, a matching key and unique job IDs', () => {
  const {compressed, receipt} = fixture();
  for (const patch of [{scope: 'bid'}, {object_key: 'jobs/wrong.json.gz'}, {ids: [ids[0], ids[0]]}]) {
    assert.throws(() => verifyJobArchive(compressed, {...receipt, ...patch}), /invalid_job_archive_receipt/);
  }
});

test('rejects a different compressed length and a digest mismatch before inspecting members', () => {
  const {compressed, receipt} = fixture();
  assert.throws(() => verifyJobArchive(compressed.subarray(1), receipt), /job_archive_size_mismatch/);
  const sha256 = 'a'.repeat(64);
  assert.throws(() => verifyJobArchive(compressed, {...receipt, sha256, object_key: `jobs/${sha256}.json.gz`}),
    /job_archive_hash_mismatch/);
});

test('rejects malformed gzip and caps the output of decompression', () => {
  const {compressed, receipt} = fixture();
  assert.throws(() => verifyJobArchive(Buffer.alloc(compressed.length), receipt), /job_archive_gzip_unreadable_or_over_limit/);
  const oversized = fixture('x'.repeat(12_000_001));
  assert.throws(() => verifyJobArchive(oversized.compressed, oversized.receipt), /job_archive_gzip_unreadable_or_over_limit/);
});

test('checks the hashed archive format, envelope IDs and exact job row membership', () => {
  const invalid = fixture('{');
  assert.throws(() => verifyJobArchive(invalid.compressed, invalid.receipt), /invalid_job_archive_json/);
  for (const patch of [{version: 2}, {scope: 'candidates'}, {ids: [ids[0]]}, {data: [archive.data[0], archive.data[0]]}]) {
    const {compressed, receipt} = fixture(JSON.stringify({...archive, ...patch}));
    assert.throws(() => verifyJobArchive(compressed, receipt), /job_archive_members_mismatch/);
  }
});

test('the offline command reads local files and reports aggregate success or a redacted failure', () => {
  const directory = mkdtempSync(join(tmpdir(), 'tenderscope-test-job-archive-'));
  const receiptPath = join(directory, 'receipt.json');
  const archivePath = join(directory, 'fixture.json.gz');
  const script = fileURLToPath(new URL('../ops/acceptance/archived-document-cohort/verify-job-archive.mjs', import.meta.url));
  const {compressed, receipt} = fixture();
  writeFileSync(receiptPath, JSON.stringify(receipt));
  writeFileSync(archivePath, compressed);
  const success = spawnSync(process.execPath, [script, receiptPath, archivePath], {encoding: 'utf8'});
  assert.equal(success.status, 0, success.stderr);
  assert.equal(JSON.parse(success.stdout).jobs, 2);
  const failure = spawnSync(process.execPath, [script, receiptPath, archivePath + '.missing'], {encoding: 'utf8'});
  assert.equal(failure.status, 1);
  assert.equal(failure.stdout, '');
  assert.equal(failure.stderr.trim(), 'job_archive_input_unreadable');
});
