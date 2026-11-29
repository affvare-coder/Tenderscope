import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {gzipSync} from 'node:zlib';
import {checkCandidateArchive} from './candidate-archive-readback.mjs';

const bid = 'GEM/2026/R/1';
const archive = {version: 1, scope: 'candidates', ids: [bid], data: [{bid_number: bid, title: 'दस्तावेज़'}]};
function fixture(value) {
  const raw = JSON.stringify(value);
  const sha256 = createHash('sha256').update(raw).digest('hex');
  const data = new Blob([gzipSync(raw)]);
  const key = 'candidates/' + sha256 + '.json.gz';
  const storage = {from(bucket) {
    assert.equal(bucket, 'tenderscope-cold-archive');
    return {async download(requestKey) {
      assert.equal(requestKey, key);
      return {data};
    }};
  }};
  return {storage, key, compressedBytes: data.size, restoredBytes: Buffer.byteLength(raw), sha256};
}

test('checks exact byte lengths, hash and members without returning archived body', async () => {
  const {storage, key, compressedBytes, restoredBytes, sha256} = fixture(archive);
  assert.deepEqual(await checkCandidateArchive({storage, key, compressedBytes}), {
    status: 'verified_candidate_archive', rows: 1, compressedBytes, restoredBytes, sha256
  });
});

test('rejects a different stored byte length', async () => {
  const input = fixture(archive);
  await assert.rejects(checkCandidateArchive({...input, compressedBytes: input.compressedBytes + 1}),
    /candidate_archive_download_mismatch/);
});

test('rejects the same-size object under the wrong SHA before parsing contents', async () => {
  const input = fixture(archive);
  const storage = {from: bucket => ({download: () => input.storage.from(bucket).download(input.key)})};
  await assert.rejects(checkCandidateArchive({...input, storage, key: 'candidates/' + '0'.repeat(64) + '.json.gz'}),
    /candidate_archive_sha256_mismatch/);
});

test('rejects verified bytes with mismatched archive membership', async () => {
  const input = fixture({...archive, ids: ['GEM/2026/R/9']});
  await assert.rejects(checkCandidateArchive(input), /candidate_archive_members_mismatch/);
});

test('rejects a non-candidate object key before Storage access', async () => {
  await assert.rejects(checkCandidateArchive({storage: null, key: 'bids/anything.json.gz', compressedBytes: 10}),
    /invalid_candidate_archive_request/);
});
