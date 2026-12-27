import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {checkOfficialArtifact, readArtifactConfiguration} from '../ops/worker-overlays/r2-artifact-pilot/r2-official-artifact.mjs';

const documentId = 'd432f387-6a06-4561-b872-a088be3dc398';
const bytes = new TextEncoder().encode('Item,Qty\nDentistry,4\n');
const hash = async data => createHash('sha256').update(data).digest('hex');
const sha256 = await hash(bytes);
const source = {kind: 'boq', availability: 'available', content_hash: sha256,
  official_url: 'https://bidplus.gem.gov.in/uploaded_documents/boq.csv'};
const endpoint = 'https://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.r2.cloudflarestorage.com/private-bucket';

function fixture(options = {}) {
  const requests = [];
  let reads = 0;
  const input = {
    documentId, endpoint, hash,
    getDocument: async id => {
      assert.equal(id, documentId);
      return ++reads === 1 ? source : options.current ?? source;
    },
    download: async url => {
      assert.equal(url, source.official_url);
      return {status: 'verified', content_hash: sha256, bytes};
    },
    request: async (url, request) => {
      requests.push({url, ...request});
      return request.method === 'PUT' ? new Response(null, {status: options.putStatus ?? 200})
        : new Response(options.readBytes ?? bytes, {status: options.getStatus ?? 200,
          headers: options.getHeaders ?? {}});
    }
  };
  return {input, requests};
}

test('requires explicit enablement and a complete private-bucket config', () => {
  assert.deepEqual(readArtifactConfiguration(() => undefined), {status: 'r2_disabled'});
  const vars = {
    TENDERSCOPE_R2_ENABLED: 'true',
    TENDERSCOPE_R2_ACCOUNT_ID: 'a'.repeat(32),
    TENDERSCOPE_R2_BUCKET: 'private-bucket',
    TENDERSCOPE_R2_ACCESS_KEY_ID: '1'.repeat(32),
    TENDERSCOPE_R2_SECRET_ACCESS_KEY: '2'.repeat(64)
  };
  assert.equal(readArtifactConfiguration(key => vars[key]).endpoint, endpoint);
  vars.TENDERSCOPE_R2_BUCKET = 'https://other.invalid';
  assert.equal(readArtifactConfiguration(key => vars[key]).status, 'r2_config_incomplete');
});

test('writes one immutable Standard object and verifies exact readback', async () => {
  const {input, requests} = fixture();
  const result = await checkOfficialArtifact(input);
  assert.deepEqual(result, {status: 'r2_copy_verified', sha256, bytes: bytes.length,
    key: `gem-artifacts/sha256/${sha256}`, reused: false});
  assert.deepEqual(requests.map(x => x.method), ['PUT', 'GET']);
  assert.equal(requests[0].url, `${endpoint}/${result.key}`);
  assert.equal(requests[0].headers['if-none-match'], '*');
  assert.equal(requests[0].headers['x-amz-content-sha256'], sha256);
  assert.equal(requests[0].headers['x-amz-storage-class'], 'STANDARD');
  assert.deepEqual(requests[0].body, bytes);
});

test('replay confirms the already-present bytes after the conditional write loses', async () => {
  const {input, requests} = fixture({putStatus: 412});
  assert.equal((await checkOfficialArtifact(input)).reused, true);
  assert.equal(requests.length, 2);
});

test('denies unverified and unavailable sources before any egress', async () => {
  const {input, requests} = fixture();
  assert.equal((await checkOfficialArtifact({...input, documentId: 'https://example.com'})).status,
    'invalid_document_id');
  assert.equal((await checkOfficialArtifact({...input, getDocument: async () => ({...source,
    availability: 'removed'})})).status, 'source_evidence_unavailable');
  assert.equal((await checkOfficialArtifact({...input, download: async () => ({status: 'verified',
    content_hash: '0'.repeat(64), bytes})})).status, 'source_hash_mismatch');
  assert.equal(requests.length, 0);
});

test('rejects truncated, altered and oversized readback even after a duplicate-key response', async () => {
  const sameLength = new Uint8Array(bytes.byteLength);
  const wrong = [bytes.slice(1), sameLength, new Uint8Array(bytes.byteLength + 1)];
  for (const readBytes of wrong) {
    const {input} = fixture({putStatus: 412, readBytes});
    assert.equal((await checkOfficialArtifact(input)).status, 'r2_readback_mismatch');
  }
});

test('rejects redirect or partial readback and stops after a forbidden write', async () => {
  for (const getStatus of [206, 302, 403]) {
    const {input} = fixture({getStatus});
    assert.equal((await checkOfficialArtifact(input)).status, 'r2_readback_failed');
  }
  const {input, requests} = fixture({putStatus: 403});
  assert.equal((await checkOfficialArtifact(input)).status, 'r2_write_failed');
  assert.equal(requests.length, 1);
});

test('reports a source changed while the immutable copy was running', async () => {
  const {input} = fixture({current: {...source, content_hash: 'f'.repeat(64)}});
  assert.equal((await checkOfficialArtifact(input)).status, 'source_changed_during_copy');
});

test('verifies a stored copy during a GeM outage with one GET and no write', async () => {
  const {input, requests} = fixture();
  const result = await checkOfficialArtifact({...input, verifyOnly: true,
    download: async () => assert.fail('stored-artifact verification reached GeM')});
  assert.deepEqual(result, {status: 'r2_stored_copy_verified', sha256, bytes: bytes.length,
    key: `gem-artifacts/sha256/${sha256}`});
  assert.deepEqual(requests.map(x => x.method), ['GET']);
});

test('fails read-only verification for missing, corrupted, or oversized objects', async () => {
  const scenarios = [
    [{getStatus: 404}, 'r2_readback_failed'],
    [{readBytes: new Uint8Array(bytes.length)}, 'r2_readback_mismatch'],
    [{readBytes: new Uint8Array(12 * 1024 * 1024 + 1)}, 'r2_readback_mismatch']
  ];
  for (const [response, status] of scenarios) {
    const {input, requests} = fixture(response);
    assert.equal((await checkOfficialArtifact({...input, verifyOnly: true,
      download: async () => assert.fail('read-only check called GeM')})).status, status);
    assert.deepEqual(requests.map(x => x.method), ['GET']);
  }
});

test('refuses to verify a pinned object after the source record changes', async () => {
  const {input} = fixture({current: {...source, content_hash: 'f'.repeat(64)}});
  assert.equal((await checkOfficialArtifact({...input, verifyOnly: true})).status,
    'source_changed_during_readback');
});

test('canonicalizes uppercase source hashes without changing the private object key or byte checks', async () => {
  for (const verifyOnly of [false, true]) {
    const {input, requests} = fixture();
    const originalDownload = input.download;
    input.getDocument = async () => ({...source, content_hash: sha256.toUpperCase()});
    input.download = async (...args) => ({...await originalDownload(...args), content_hash: sha256.toUpperCase()});
    const out = await checkOfficialArtifact({...input, verifyOnly});
    assert.equal(out.status, verifyOnly ? 'r2_stored_copy_verified' : 'r2_copy_verified');
    assert.equal(out.key, 'gem-artifacts/sha256/' + sha256);
    assert.ok(requests.every(x => x.url.endsWith('/' + sha256)));
  }
});

test('malformed hash stays rejected without R2 access', async () => {
  const {input, requests} = fixture();
  input.getDocument = async () => ({...source, content_hash: 'G' + sha256.slice(1)});
  assert.equal((await checkOfficialArtifact(input)).status, 'source_evidence_unavailable');
  assert.equal(requests.length, 0);
});
